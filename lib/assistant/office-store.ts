import "server-only";
import { AssistantStore } from "./store";
import { SealError } from "./budget";
import { decodeFields } from "../firebase/projects-read";
import { encodeFields, DraftStoreError } from "../firebase/project-drafts";
import { chunkId, type OfficeConversation, type OfficeConversationRow, type TranscriptChunk } from "../assistant-transcript";

/** Office visibility is limited to the transcript and proposal summary.
 * All mutation and prepared-file paths still check the original owner's UID.
 * Legacy proposals are listed without inventing a transcript or migrating a
 * colleague's data. Every REST request uses the viewing broker's own token. */
export class OfficeConversationStore extends AssistantStore {
  private readerToken: string;
  constructor(uid: string, token: string) { super(uid, token); this.readerToken = token; }
  private officePath(id: string) { this.path(id); return `assistantConversations/${id}`; }
  private async query(collection: string, page?: { after: number; limit: number }) {
    const result: { name: string; updateTime: string; fields: Record<string, unknown> }[] = [];
    let after: string | undefined = page?.after ? `${this.root}/${collection}/${chunkId(page.after - 1)}` : undefined;
    do {
      const slash = collection.lastIndexOf("/"), parent = slash < 0 ? "" : collection.slice(0, slash);
      const rows = await this.request(`${parent}:runQuery`, { structuredQuery: {
        from: [{ collectionId: collection.slice(slash + 1) }], orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }], limit: page?.limit ?? 100,
        ...(after ? { startAt: { values: [{ referenceValue: after }], before: false } } : {}) } });
      const batch = (rows ?? []).flatMap((r: { document?: typeof result[number] }) => r.document ? [r.document] : []);
      result.push(...batch); after = !page && batch.length === 100 ? batch.at(-1)!.name : undefined;
    } while (after);
    return result;
  }
  private async row(id: string, document?: { fields: Record<string, unknown>; updateTime: string }): Promise<OfficeConversationRow> {
    this.path(id);
    const doc = document ?? await this.request(this.officePath(id));
    if (!doc) {
      const stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id);
      return { id, ownerUid: this.uid, ownerName: "თქვენ", name: stored.draft.project.name,
        updateTime: stored.updateTime, spent: ledger.value.spent, reserved: ledger.value.reserved,
        closed: ledger.value.closed, published: ledger.value.published === true, hasTranscript: false };
    }
    const shared = decodeFields(doc.fields), ownerUid = String(shared.ownerUid);
    const ledger = await new AssistantStore(ownerUid, this.readerToken).getLedger(id);
    return { id, ownerUid, ownerName: String(shared.ownerName), name: String(shared.name), updateTime: doc.updateTime,
      spent: ledger.value.spent, reserved: ledger.value.reserved, closed: ledger.value.closed,
      published: ledger.value.published === true, hasTranscript: true };
  }
  async listOffice() {
    // One conversation whose ledger was sealed under an earlier key used to
    // fail the whole list (the assistant page opened on an error); it is
    // left out instead. Any other failure still reaches the office.
    const rows = await Promise.all((await this.query("assistantConversations")).map(doc => this.row(doc.name.split("/").at(-1)!, doc)
      .catch(error => { if (error instanceof SealError) return null; throw error; })));
    const shared = rows.filter(row => row !== null);
    const own = (await this.listConversations()).filter(row => !shared.some(s => s.id === row.id)).map(row => ({ ...row, ownerUid: this.uid, ownerName: "თქვენ", spent: 0, reserved: 0, hasTranscript: false }));
    for (const row of own) { const ledger = await this.getLedger(row.id); row.spent = ledger.value.spent; row.reserved = ledger.value.reserved; }
    return [...shared, ...own].sort((a, b) => b.updateTime.localeCompare(a.updateTime));
  }
  async readOffice(id: string, after = 0): Promise<OfficeConversation> {
    const row = await this.row(id), meta = await this.request(this.officePath(id));
    const count = Number(decodeFields(meta?.fields).count ?? 0);
    if (!Number.isInteger(after) || after < 0 || after > 100000) throw new DraftStoreError("საუბრის გვერდი ვერ შემოწმდა.");
    const page = await this.query(`${this.officePath(id)}/messages`, { after, limit: 40 });
    const transcript = page.flatMap(doc => {
      const v = decodeFields(doc.fields);
      return Number(v.index) < count ? [{ role: v.role as "user" | "assistant", text: String(v.text), files: String(v.files).split("\n").filter(Boolean) }] : [];
    });
    const next = page.length ? Number(decodeFields(page.at(-1)!.fields).index) + 1 : count;
    return { row, transcript, ...(next < count ? { next } : {}) };
  }
  async share(id: string, ownerName: string, count: unknown, chunks: unknown, create = false, expectedRevision?: unknown) {
    const stored = await this.drafts.getOwn(id); // Ownership is checked before any shared write.
    if (!Number.isInteger(count) || Number(count) < 0 || Number(count) > 100000 || !Array.isArray(chunks) || chunks.length > 80) throw new DraftStoreError("საუბრის ჩანაწერი მეტისმეტად დიდია.");
    const clean: TranscriptChunk[] = chunks.map(v => {
      if (!v || Object.keys(v).some(k => !["index", "role", "text", "files"].includes(k)) || !Number.isInteger(v.index) || v.index < 0 || v.index >= Number(count)
        || !["user", "assistant"].includes(v.role) || typeof v.text !== "string" || Array.from(v.text).length > 6000 || typeof v.files !== "string" || v.files.length > 12000) throw new DraftStoreError("საუბრის ჩანაწერი ვერ შემოწმდა.");
      return { index: v.index, role: v.role, text: v.text, files: v.files };
    });
    const meta = await this.request(this.officePath(id));
    if (!meta && !create) throw new DraftStoreError("ძველი საუბარი მხოლოდ თქვენს მოწყობილობაზე რჩება.");
    // Reading the latest revision inside this request alone is not enough:
    // another device may have appended words since this browser last read it.
    // Refuse its stale mirror before it can truncate the newer conversation.
    if (meta && (typeof expectedRevision !== "string" || expectedRevision !== meta.updateTime)) throw new DraftStoreError("საუბარი სხვა მოწყობილობაზე განახლდა. შეტყობინება შენარჩუნებულია; განაახლეთ საუბარი და ხელახლა გააგზავნეთ.", 409);
    const writes = [{ ...this.write(this.officePath(id), { version: 1, ownerUid: this.uid, ownerName: ownerName.slice(0, 200), name: stored.draft.project.name.slice(0, 200), count: Number(count) }, meta?.updateTime ?? null), updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }] },
      ...clean.map(chunk => ({ update: { name: `${this.root}/${this.officePath(id)}/messages/${chunkId(chunk.index)}`, fields: encodeFields({ ownerUid: this.uid, ...chunk }) } }))];
    const result = await this.commit(writes);
    return result.writeResults[0].updateTime as string;
  }
  async deleteOffice(id: string) {
    const meta = await this.request(this.officePath(id));
    if (!meta) return;
    if (decodeFields(meta.fields).ownerUid !== this.uid) throw new DraftStoreError("ეს საუბარი სხვა თანამშრომელს ეკუთვნის.", 403);
    const docs = await this.query(`${this.officePath(id)}/messages`);
    for (let start = 0; start < docs.length; start += 400) await this.commit(docs.slice(start, start + 400).map(doc => ({ delete: doc.name })));
    await this.commit([{ delete: meta.name, currentDocument: { updateTime: meta.updateTime } }]);
  }
}
