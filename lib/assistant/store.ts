import "server-only";
import { firebaseConfig } from "../firebase/config";
import { encodeFields, DraftStoreError, ProjectDraftStore, type StoredDraft } from "../firebase/project-drafts";
import { decodeFields } from "../firebase/projects-read";
import { hash, initialLedger, sealLedger, verifyLedger, recordSeal, SealError } from "./budget";
import type { AssistantLedger, StagedSource } from "./types";

/** These records use the broker's token, never the VIP service account.
 * Manifests live under the owner, rather than under a deletable draft, so a
 * later visit can remove that broker's old reading-service files reliably. */
type Document = { name: string; updateTime: string; fields: Record<string, unknown> };
type RecordVersion<T> = { value: T; updateTime: string };
export class AssistantStore {
  readonly drafts: ProjectDraftStore;
  readonly uid: string;
  private token: string;
  protected root: string;
  protected api: string;
  constructor(uid: string, token: string, drafts = new ProjectDraftStore({ uid, token })) {
    if (!uid || !token || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new DraftStoreError("Broker session required.", 401);
    this.uid = uid; this.token = token; this.drafts = drafts;
    this.root = `projects/${firebaseConfig().projectId}/databases/(default)/documents`;
    this.api = `https://firestore.googleapis.com/v1/${this.root}`;
  }
  protected path(id: string) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new DraftStoreError("Invalid conversation id.");
    return `assistantUsage/${this.uid}/conversations/${id}`;
  }
  protected async request(path: string, body?: unknown) {
    const response = await fetch(`${this.api}${path.startsWith(":") ? "" : "/"}${path}`, { method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (response.status === 404) return null;
    if (!response.ok) throw new DraftStoreError(response.status === 409 || response.status === 400 ? "Conflict: review again; no automatic retry." : "Assistant storage unavailable; rules need publishing.", response.status === 409 || response.status === 400 ? 409 : 503);
    return response.json();
  }
  protected async commit(writes: unknown[]) {
    // documents:commit is a sibling of documents, not a document path.
    const response = await fetch(`${this.api}:commit`, { method: "POST", headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: JSON.stringify({ writes }), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new DraftStoreError("ხარჯი ან პროექტი შეიცვალა. განაახლეთ და გადაამოწმეთ; წაკითხვა აღარ გამეორდება.", response.status === 409 || response.status === 400 ? 409 : 503);
    return response.json();
  }
  protected write(path: string, value: object, updateTime: string | null) {
    return { update: { name: `${this.root}/${path}`, fields: encodeFields(value as Record<string, unknown>) },
      currentDocument: updateTime ? { updateTime } : { exists: false } };
  }
  async getLedger(id: string): Promise<RecordVersion<AssistantLedger>> {
    const document: Document | null = await this.request(this.path(id));
    if (!document) throw new DraftStoreError("საუბარი ვერ მოიძებნა.", 404);
    const value = decodeFields(document.fields) as unknown as AssistantLedger;
    verifyLedger(this.uid, id, value);
    return { value, updateTime: document.updateTime };
  }
  async putLedger(id: string, ledger: AssistantLedger, updateTime: string) {
    const value = sealLedger(this.uid, id, ledger);
    const result = await this.commit([this.write(this.path(id), value, updateTime)]);
    return { value, updateTime: result.writeResults[0].updateTime };
  }
  async create(input: { slug?: string; visibility?: "public" | "vip"; kind?: "new" | "edit"; ceiling?: number } = {}) {
    const ledger = initialLedger(input.ceiling);
    const stored = await this.drafts.create(input);
    const value = sealLedger(this.uid, stored.draft.id, ledger);
    await this.commit([this.write(this.path(stored.draft.id), value, null)]);
    return { stored, ledger: value };
  }
  async listConversations() {
    const conversations = [];
    for (const stored of await this.drafts.listOwn()) {
      // Stage 1 proposals without an assistant ledger are not conversations.
      // A ledger sealed under an earlier key (lib/signing-key.ts) can never
      // spend again; leaving it out keeps every newer conversation reachable.
      const ledger = await this.getLedger(stored.draft.id).catch(error => {
        if (error instanceof DraftStoreError && error.status === 404 || error instanceof SealError) return null;
        throw error;
      });
      if (ledger) conversations.push({ id: stored.draft.id, name: stored.draft.project.name, updateTime: stored.updateTime,
        published: ledger.value.published === true, closed: ledger.value.closed });
    }
    return conversations.sort((a, b) => b.updateTime.localeCompare(a.updateTime));
  }
  async deleteConversation(id: string, expected: string) {
    const stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id);
    if (stored.updateTime !== expected || ledger.value.pending) throw new DraftStoreError("საუბარი შეიცვალა ან წაკითხვა მიმდინარეობს. განაახლეთ და გადაამოწმეთ.", 409);
    // Close spending and remove the private proposal atomically. The ledger
    // and claims survive deletion, so a removed conversation cannot reset cost.
    await this.commit([this.write(this.path(id), sealLedger(this.uid, id, { ...ledger.value, closed: true }), ledger.updateTime),
      { delete: `${this.root}/projectDrafts/${id}`, currentDocument: { updateTime: expected } }]);
  }
  async claim(id: string, ledger: AssistantLedger, updateTime: string, nonce: string, reserve: number, now: number) {
    const hourDocument: Document | null = await this.request(`aiImportUsage/${this.uid}`);
    const old = decodeFields(hourDocument?.fields), hour = Math.floor(now / 3_600_000);
    const count = old.hour === hour ? Number(old.count) + 1 : 1;
    if (count > 30) throw new DraftStoreError("ამ საათში ბევრი წაკითხვა შესრულდა. ცოტა მოგვიანებით გააგრძელეთ.", 429);
    const next = sealLedger(this.uid, id, { ...ledger, reserved: ledger.reserved + reserve, calls: ledger.calls + 1, pending: nonce, pendingAt: now });
    const result = await this.commit([
      this.write(this.path(id), next, updateTime),
      this.write(`aiImportUsage/${this.uid}`, { hour, count }, hourDocument?.updateTime ?? null),
      this.write(`assistantUsage/${this.uid}/claims/${hash({ assistant: id, nonce })}`, { run: id, reserve }, null),
    ]);
    return { value: next, updateTime: result.writeResults[0].updateTime };
  }
  async sources(): Promise<StagedSource[]> {
    const rows = await this.request(`assistantFiles/${this.uid}:runQuery`, { structuredQuery: { from: [{ collectionId: "parts" }] } });
    return (rows ?? []).flatMap((row: { document?: Document }) => {
      if (!row.document) return [];
      // A record sealed under an earlier key is never read: refusing every
      // file because of one old record stopped the owner's new reads too.
      const { seal, ...source } = decodeFields(row.document.fields);
      return seal === recordSeal(`files:${this.uid}`, source) ? [source as unknown as StagedSource] : [];
    });
  }
  async saveSource(source: StagedSource & { conversationId: string }, expected: string | null = null) {
    await this.commit([this.write(`assistantFiles/${this.uid}/parts/${source.id}`, { ...source, seal: recordSeal(`files:${this.uid}`, source) }, expected)]);
  }
  async removeSource(id: string) {
    if (!/^[a-f0-9]{64}$/.test(id)) throw new DraftStoreError("Invalid source id.");
    const document: Document | null = await this.request(`assistantFiles/${this.uid}/parts/${id}`);
    if (document) await this.commit([{ delete: document.name, currentDocument: { updateTime: document.updateTime } }]);
  }
  async ownSources(id: string) {
    this.path(id);
    return (await this.sources()).filter(source => (source as StagedSource & { conversationId: string }).conversationId === id);
  }
  async snapshot(id: string): Promise<{ stored: StoredDraft; ledger: AssistantLedger; sources: StagedSource[] }> {
    const stored = await this.drafts.getOwn(id);
    const { value } = await this.getLedger(id);
    // A checklist does not need full workbook text. Returning every staged
    // table would put a reload back above Vercel's response-size limit.
    return { stored, ledger: value, sources: (await this.ownSources(id)).map(({ text, ...source }) => { void text; return source; }) };
  }
}
