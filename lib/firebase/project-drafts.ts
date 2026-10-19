import "server-only";
import { firebaseConfig } from "./config";
import { COLLECTIONS } from "./collections";
import { decodeFields } from "./projects-read";
import { bearerToken, verifyAdmin } from "./verify-admin";
import { parseProjectDoc } from "../projects";
import { validateProposedBoard } from "../availability-import";
import { boardSaveFields, projectSaveFields } from "../project-save";
import { createProjectDraft, draftDiff, draftToPublishable, equalValue, linkCatalogueDrawings, setDraftVisibility, setProjectFacts, withPictureCopies, type CatalogueApartment, type ProjectDraft, type ProjectSnapshot } from "../project-draft";
import { dispatchDraftTool, DRAFT_MUTATION_TOOLS, type DraftToolCall, type DraftToolContext } from "../project-draft-tools";
import { confirmationProject } from "../assistant-questions";

/**
 * All reads and writes carry the broker's own ID token. There is no fallback
 * to the read-only VIP service account. A commit uses Firestore updateTime,
 * including on deletion, and is attempted once: conflicts need a new review.
 */
export class DraftStoreError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
type StoredDocument = { name: string; fields: Record<string, unknown>; updateTime: string };
type Session = { uid: string; token: string };
export type StoredDraft = { draft: ProjectDraft; updateTime: string };

const validId = (id: string) => /^[A-Za-z0-9_-]{1,80}$/.test(id);
const validSlug = (slug: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
const validTime = (time: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(time);

export function encodeValue(value: unknown): unknown {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number" && Number.isFinite(value)) return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  if (value && typeof value === "object") return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } };
  throw new DraftStoreError("Unsupported stored value.");
}
export function encodeFields(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, encodeValue(v)]));
}

/** A conservative encoded-REST bound leaves room for Firestore field overhead. */
export function assertDraftSize(draft: ProjectDraft) {
  if (Buffer.byteLength(JSON.stringify(encodeFields(draft)), "utf8") > 850_000) throw new DraftStoreError("Draft is too large; split source material or shorten text before adding more rows.", 413);
}

/** Refuse lossy stored drafts rather than silently erase malformed apartments. */
function parseDraft(id: string, value: Record<string, unknown>): ProjectDraft {
  const d = structuredClone(value) as unknown as ProjectDraft;
  // Old private proposals predate this optional stored field. Normalize only
  // its absence, keeping the refusal of every other malformed value intact.
  if (d.project && d.project.pricesHidden === undefined) d.project.pricesHidden = false;
  if (d.base?.project && d.base.project.pricesHidden === undefined) d.base.project.pricesHidden = false;
  if (d.version !== 1 || d.id !== id || typeof d.ownerUid !== "string" || !validSlug(d.slug) || !["new", "edit"].includes(d.kind)
    || !validTime(d.createdAt) || !validTime(d.updatedAt) || (d.marketRateSet !== undefined && typeof d.marketRateSet !== "boolean") || !d.project || d.project.slug !== d.slug
    || !equalValue(parseProjectDoc(d.slug, d.project), d.project) || !Array.isArray(d.units) || (d.units.length > 0 && !validateProposedBoard(d.units))
    || typeof d.fileName !== "string" || d.fileName.length > 200 || !Array.isArray(d.sourceFiles) || d.sourceFiles.length > 100 || d.sourceFiles.some(s => typeof s !== "string" || s.length > 200)
    || !Array.isArray(d.questions) || d.questions.length > 100 || d.questions.some(q => !q || typeof q.id !== "string" || typeof q.question !== "string" || (q.answer !== null && typeof q.answer !== "string"))
    || !Array.isArray(d.drawingConfirmations) || d.drawingConfirmations.length > 200 || d.drawingConfirmations.some(f => !f || typeof f.image !== "string" || typeof f.block !== "string" || typeof f.proposedNumbers !== "string" || typeof f.printedLabel !== "string" || typeof f.confirmed !== "boolean")
    || (d.kind === "new" ? d.base !== null : !d.base || d.base.project.slug !== d.slug || !validTime(d.base.projectUpdateTime) || (d.base.boardUpdateTime !== null && !validTime(d.base.boardUpdateTime)) || !equalValue(parseProjectDoc(d.slug, d.base.project), d.base.project) || !Array.isArray(d.base.units) || (d.base.units.length > 0 && !validateProposedBoard(d.base.units)))) {
    throw new DraftStoreError("Stored draft needs review; no data was changed.");
  }
  assertDraftSize(d);
  return d;
}

export class ProjectDraftStore implements DraftToolContext {
  private session: Session;
  private root: string;
  private api: string;
  private afterEdit: () => Promise<void>;
  constructor(session: Session, afterEdit = async () => {
    const { revalidateTag } = await import("next/cache");
    revalidateTag("site-projects", { expire: 0 });
  }) {
    if (!session.uid || !session.token) throw new DraftStoreError("Broker session required.", 401);
    this.session = session;
    this.afterEdit = afterEdit;
    this.root = `projects/${firebaseConfig().projectId}/databases/(default)/documents`;
    this.api = `https://firestore.googleapis.com/v1/${this.root}`;
  }
  private async request(path: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
    const response = await fetch(`${this.api}${path}`, { method, headers: { authorization: `Bearer ${this.session.token}`, "content-type": "application/json" },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      const failure = await response.json().catch(() => ({}));
      if (response.status === 409 || failure.error?.status === "FAILED_PRECONDITION" || failure.error?.status === "ABORTED") throw new DraftStoreError("Conflict: content changed since review. Reload and review; this write was not retried.", 409);
      if (response.status === 404) return null;
      // Name the call and Firestore's own status, never a body or a value:
      // the first live assistant edit (2026-10-07) failed with a bare 403 and
      // nothing in the logs said which of its five requests was refused.
      const call = `${method} ${path.split("?")[0].replace(/^\/([^/]+)\/.*$/, "/$1/…")} ${failure.error?.status ?? response.status}`;
      throw new DraftStoreError(response.status === 403 ? `Broker access denied; draft rules may need publishing (${call}).` : `Draft storage request failed (${call}).`, response.status === 403 ? 403 : 502);
    }
    return response.json();
  }
  private async read(collection: string, id: string, transaction?: string): Promise<StoredDocument | null> {
    if (!validId(id)) throw new DraftStoreError("Invalid document id.");
    return this.request(`/${collection}/${id}${transaction ? `?transaction=${encodeURIComponent(transaction)}` : ""}`);
  }
  async getProject(slug: string, transaction?: string): Promise<ProjectSnapshot> {
    if (!validSlug(slug)) throw new DraftStoreError("Invalid project slug.");
    const document = await this.read(COLLECTIONS.projects, slug, transaction);
    if (!document) throw new DraftStoreError("Project not found.", 404);
    // Read the board with the same session: a denied VIP read is not a missing board.
    const board = await this.read(COLLECTIONS.availability, slug, transaction);
    const fields = decodeFields(board?.fields);
    const units = fields.units ?? [];
    if (!Array.isArray(units) || (board && !validateProposedBoard(units))) throw new DraftStoreError("Published apartment board needs review.");
    return { project: parseProjectDoc(slug, decodeFields(document.fields)), units: units as ProjectSnapshot["units"],
      fileName: typeof fields.fileName === "string" ? fields.fileName : "", projectUpdateTime: document.updateTime, boardUpdateTime: board?.updateTime ?? null };
  }
  async listProjects(): Promise<ProjectSnapshot[]> {
    const rows = await this.request(":runQuery", { structuredQuery: { from: [{ collectionId: COLLECTIONS.projects }] } });
    return Promise.all((rows as { document?: StoredDocument }[]).flatMap(row => row.document ? [this.getProject(row.document.name.split("/").pop()!)] : []));
  }
  async getOwn(id: string): Promise<StoredDraft> {
    const document = await this.read(COLLECTIONS.projectDrafts, id);
    if (!document) throw new DraftStoreError("Draft not found.", 404);
    const fields = decodeFields(document.fields);
    if (fields.ownerUid !== this.session.uid) throw new DraftStoreError("This draft belongs to another broker.", 403);
    return { draft: parseDraft(id, fields), updateTime: document.updateTime };
  }
  async listOwn(): Promise<StoredDraft[]> {
    const rows = await this.request(":runQuery", { structuredQuery: { from: [{ collectionId: COLLECTIONS.projectDrafts }],
      where: { fieldFilter: { field: { fieldPath: "ownerUid" }, op: "EQUAL", value: { stringValue: this.session.uid } } } } });
    return (rows as { document?: StoredDocument }[]).flatMap(row => {
      if (!row.document) return [];
      const fields = decodeFields(row.document.fields);
      if (fields.ownerUid !== this.session.uid) throw new DraftStoreError("Draft owner mismatch.", 403);
      return [{ draft: parseDraft(row.document.name.split("/").pop()!, fields), updateTime: row.document.updateTime }];
    });
  }
  private async writeDraft(draft: ProjectDraft, expected: string | null) {
    assertDraftSize(draft);
    const fields = encodeFields(draft);
    delete fields.updatedAt;
    if (expected === null) delete fields.createdAt;
    else fields.createdAt = { timestampValue: draft.createdAt };
    const result = await this.request(":commit", { writes: [{ update: { name: `${this.root}/${COLLECTIONS.projectDrafts}/${draft.id}`, fields },
      updateTransforms: [...(expected === null ? [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }] : []), { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: expected === null ? { exists: false } : { updateTime: expected } }] });
    if (!result) throw new DraftStoreError("Draft commit failed.", 502);
    const time = result.writeResults[0].updateTime;
    const timestamps = result.writeResults[0].transformResults;
    return { draft: { ...draft, updatedAt: timestamps?.at(-1)?.timestampValue ?? time,
      createdAt: expected === null ? timestamps?.[0]?.timestampValue ?? time : draft.createdAt }, updateTime: time };
  }
  async create(input: { slug?: string; visibility?: "public" | "vip"; kind?: "new" | "edit" } = {}) {
    if ((input.slug !== undefined && !validSlug(input.slug)) || (input.kind === "edit" && !input.slug) || (input.visibility !== undefined && !["public", "vip"].includes(input.visibility)) || (input.kind !== undefined && !["new", "edit"].includes(input.kind))) throw new DraftStoreError("Invalid new draft input.");
    const id = crypto.randomUUID();
    let draft = createProjectDraft({ id, ownerUid: this.session.uid, slug: input.slug ?? `conversation-${id}`, now: new Date().toISOString(), visibility: input.visibility });
    if (input.kind === "edit") {
      const outcome = await dispatchDraftTool(draft, { name: "start_edit", input: { slug: input.slug! } }, this);
      if (!outcome.result.ok) throw new DraftStoreError(outcome.result.refused.join(" "));
      draft = outcome.draft;
    }
    return this.writeDraft(draft, null);
  }
  async apply(id: string | null, expected: string | null, calls: DraftToolCall[]) {
    if (!Array.isArray(calls) || calls.length < 1 || calls.length > 50 || calls.some(call => !call || typeof call !== "object" || Object.keys(call).some(k => !["name", "input"].includes(k)))) throw new DraftStoreError("Supply 1 to 50 tool calls with name and input.");
    const mutating = calls.some(call => DRAFT_MUTATION_TOOLS.has(call.name));
    if (mutating && !id) throw new DraftStoreError("A draft id is required for changes.");
    const stored = id ? await this.getOwn(id) : null;
    if (mutating && (!expected || stored!.updateTime !== expected)) throw new DraftStoreError("Conflict: draft changed since review. Reload; no retry was attempted.", 409);
    let draft = stored?.draft ?? createProjectDraft({ id: "read-only", ownerUid: this.session.uid, slug: "read-only", now: new Date().toISOString() });
    const results = [];
    for (const call of calls) {
      const outcome = await dispatchDraftTool(draft, call, this);
      results.push(outcome.result);
      // Refused batches are atomic at the draft boundary, even if an earlier
      // call succeeded in memory. Nothing misleading is partially persisted.
      if (!outcome.result.ok) return { draft: stored?.draft ?? null, updateTime: stored?.updateTime ?? null, applied: false, results };
      draft = outcome.draft;
    }
    if (!mutating || equalValue(draft, stored?.draft)) return { draft: stored?.draft ?? null, updateTime: stored?.updateTime ?? null, applied: false, results };
    return { ...await this.writeDraft(draft, expected), applied: true, results };
  }
  async deleteOwn(id: string, expected: string) {
    const stored = await this.getOwn(id);
    if (!expected || expected !== stored.updateTime) throw new DraftStoreError("Conflict: draft changed since review.", 409);
    await this.request(":commit", { writes: [{ delete: `${this.root}/${COLLECTIONS.projectDrafts}/${id}`, currentDocument: { updateTime: expected } }] });
  }

  /** Preview controls share the tools' parser/access checks but visibility
   * stays an explicit office action. The reviewed version prevents stale edits. */
  async configureNew(id: string, expected: string, input: { slug?: string; visibility?: "public" | "vip" }, photos: Record<string, string> = {}) {
    const stored = await this.getOwn(id);
    if (stored.updateTime !== expected) throw new DraftStoreError("Conflict: proposal changed since review.", 409);
    if (stored.draft.kind !== "new" || Object.keys(input).some(k => !["slug", "visibility"].includes(k))) throw new DraftStoreError("Only a new proposal can be configured.");
    let outcome = setProjectFacts(stored.draft, input.slug === undefined ? {} : { slug: input.slug });
    if (outcome.result.ok && input.visibility !== undefined) outcome = setDraftVisibility(withPictureCopies(outcome.draft, photos), input.visibility);
    if (!outcome.result.ok) throw new DraftStoreError("ბმული ან ფოტოების წვდომა გადასამოწმებელია. მხოლოდ შესაბამისი წვდომის ფოტოები გამოიყენეთ.");
    return this.writeDraft(outcome.draft, expected);
  }

  /** Free office action after a turn. The route read the catalogue itself;
   * the reducer links by number and area, never through the model. */
  async linkCatalogue(id: string, expected: string, input: { apartments: CatalogueApartment[]; drawings: { drawing: string; image: string }[] }) {
    const stored = await this.getOwn(id);
    if (stored.updateTime !== expected) throw new DraftStoreError("პროექტი შეიცვალა. განაახლეთ და კვლავ სცადეთ.", 409);
    const outcome = linkCatalogueDrawings(stored.draft, input);
    if (!outcome.result.ok) throw new DraftStoreError("ნახაზების წვდომა პროექტის ტიპს არ შეესაბამება. ბმული თავიდან დაამატეთ.");
    return { stored: outcome.linked ? await this.writeDraft(outcome.draft, expected) : stored, linked: outcome.linked };
  }

  /** Broker action only, outside the model dispatcher. The reviewed label,
   * image and apartment numbers must still match the proposal exactly. */
  async confirmDrawing(id: string, expected: string, input: { image: string; block: string; numbers: string; printedLabel: string }) {
    const stored = await this.getOwn(id);
    if (stored.updateTime !== expected) throw new DraftStoreError("Conflict: drawing proposal changed since review.", 409);
    const flag = stored.draft.drawingConfirmations.find(f => f.image === input.image && f.block === input.block && f.proposedNumbers === input.numbers && f.printedLabel === input.printedLabel && !f.confirmed);
    if (!flag) throw new DraftStoreError("Drawing label no longer matches the reviewed proposal.");
    const draft = { ...stored.draft,
      drawingConfirmations: stored.draft.drawingConfirmations.map(f => f === flag ? { ...f, confirmed: true } : f),
      project: { ...stored.draft.project, layoutImages: stored.draft.project.layoutImages.map(d => d.image === flag.image && d.block === flag.block ? { ...d, number: flag.proposedNumbers } : d) } };
    return this.writeDraft(draft, expected);
  }

  /** Only an explicit broker confirmation calls this function. The model
   * dispatcher has no route to it, so proposing edits cannot write live content. */
  async applyEdit(draft: ProjectDraft, reviewedUpdateTime?: string) {
    if (draft.ownerUid !== this.session.uid) throw new DraftStoreError("This draft belongs to another broker.", 403);
    if (draft.kind !== "edit" || !draft.base || draft.project.slug !== draft.slug || draft.base.project.slug !== draft.slug || !validSlug(draft.slug)) throw new DraftStoreError("A valid same-project edit base is required.");
    const diff = draftDiff(draft);
    if (diff.problems.length) throw new DraftStoreError(diff.problems.some(p => p.startsWith("Existing apartments cannot be deleted")) ? "არსებული ბინები არ წაიშლება. დატოვეთ სიაში ან მდგომარეობა შეცვალეთ." : "დადასტურებამდე შეთავაზების დარჩენილი კითხვები და მონაცემები გადაამოწმეთ.");
    if (!equalValue(draft.project.motion, draft.base.project.motion)) throw new DraftStoreError("Motion is a developer step; an edit must preserve it unchanged.");
    if (draft.project.pricesHidden !== draft.base.project.pricesHidden) throw new DraftStoreError("Price visibility is an office switch; an assistant edit must preserve it unchanged.");
    // No REST transaction: a Firebase ID token may not open one, and
    // :beginTransaction answers PERMISSION_DENIED (the first live edit,
    // 2026-10-07; the mocks had allowed it). One :commit is atomic on its own,
    // and each write's currentDocument precondition is the conflict lock: it
    // fails unless the project, the board and the reviewed draft are exactly
    // as reviewed. This read only turns a known conflict into a plain refusal.
    // A boardless edit writes no board, so its absence is checked here alone.
    const current = await this.getProject(draft.slug);
    if (current.projectUpdateTime !== draft.base.projectUpdateTime || current.boardUpdateTime !== draft.base.boardUpdateTime) throw new DraftStoreError("Conflict: project or board changed since start_edit.", 409);
    // Reuse the existing save payloads and board validator. A single REST
    // commit holds both updateTime locks: calling the two browser SDK saves
    // sequentially could not.
    const write = (collection: string, fields: Record<string, unknown>, updateTime: string | null) => ({
      update: { name: `${this.root}/${collection}/${draft.slug}`, fields: encodeFields(fields) },
      updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: updateTime ? { updateTime } : { exists: false },
    });
    const { project, units } = draftToPublishable(draft);
    // Keep the stored plan figures, as the existing editor does. Public reads
    // derive sale minima from the board; a sale must not rewrite presentation.
    // confirmationProject, not draft.project: with a picture question still
    // open, the plan pictures stay the published ones like every other picture.
    const storedProject = { ...project, plans: confirmationProject(draft).plans };
    const draftFields = encodeFields(draft);
    draftFields.createdAt = { timestampValue: draft.createdAt };
    delete draftFields.updatedAt;
    await this.request(":commit", { writes: [write(COLLECTIONS.projects, projectSaveFields(storedProject, this.session.uid), draft.base.projectUpdateTime),
      ...(units.length ? [write(COLLECTIONS.availability, boardSaveFields(units, draft.fileName, this.session.uid), draft.base.boardUpdateTime)] : []),
      // An assistant confirmation locks the reviewed draft too. The version
      // check joins the live writes, rather than relying on a preceding read.
      ...(reviewedUpdateTime ? [{ update: { name: `${this.root}/${COLLECTIONS.projectDrafts}/${draft.id}`, fields: draftFields },
        updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }], currentDocument: { updateTime: reviewedUpdateTime } }] : [])] });
    await this.afterEdit();
    return diff;
  }
}

export async function applyEdit(draft: ProjectDraft, request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) throw new DraftStoreError(admin.error, admin.status);
  return new ProjectDraftStore({ uid: admin.uid, token: bearerToken(request) }).applyEdit(draft);
}
