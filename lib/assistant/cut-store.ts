import "server-only";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import { AssistantStore } from "./store";
import { recordSeal, hash, historyHash, sealLedger } from "./budget";
import { decodeFields } from "../firebase/projects-read";
import { assertDraftSize, DraftStoreError, encodeFields, type StoredDraft } from "../firebase/project-drafts";
import { applyPictureCut, CUTS_PER_CONVERSATION, CUTS_PER_TURN, projectPictureUrls, type CutState, type PictureCut } from "../assistant-cuts";
import type { AssistantLedger } from "./types";
import { cutAssets, type CutAssets } from "./cut-assets";
import { removeDraftPicture, type DrawingConfirmation } from "../project-draft";
import { pictureStatus } from "../assistant-picture-review";
import type { PictureCheck } from "../assistant-cuts";
import { appendCheckResult } from "./check-history";

/** Cut manifests survive proposal deletion, separately from content-free
 * spending. A checkpoint, cut completion and their history seals commit with
 * a compare-and-swap lock on the private proposal. No live project is written.
 * The stored tool result also repairs a lost *free* completion response; paid
 * messages and thinking prefixes are never rewritten or automatically resumed. */
type Version = { value: CutState; updateTime: string | null };
const emptyState = (id: string): CutState => ({ conversationId: id, slug: "", total: 0, turnKey: "", turnCount: 0, draftHash: "", cuts: [] });
// Key order is not data: Firestore returns map fields in its own order, so a
// hash of the in-memory draft never matched the same draft read back, and every
// live cut was refused as "changed" (2026-10-07). Sort keys before hashing.
const sortedKeys = (value: unknown): unknown => Array.isArray(value) ? value.map(sortedKeys)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(k => [k, sortedKeys((value as Record<string, unknown>)[k])])) : value;
export const cutDraftHash = (stored: StoredDraft) => { const { updatedAt, ...draft } = stored.draft; void updatedAt; return hash(sortedKeys(JSON.parse(JSON.stringify(draft)))); };
export class AssistantCutStore extends AssistantStore {
  private cutPath(id: string) { this.path(id); return `assistantCuts/${this.uid}/conversations/${id}`; }
  private unpack(document: { fields: Record<string, unknown>; updateTime: string } | null, id: string): Version {
    if (!document) return { value: emptyState(id), updateTime: null };
    const { seal, ...value } = decodeFields(document.fields);
    const state = value as unknown as CutState;
    if (seal !== recordSeal(`cuts:${this.uid}`, value) || state.conversationId !== id || !Array.isArray(state.cuts) || state.total !== state.cuts.length || state.total > CUTS_PER_CONVERSATION || state.turnCount > CUTS_PER_TURN) throw new DraftStoreError("სურათების ჩანაწერი ვერ დადასტურდა.");
    return { value: state, updateTime: document.updateTime };
  }
  async getCuts(id: string) { return this.unpack(await this.request(this.cutPath(id)), id); }
  protected cutWrite(state: CutState, time: string | null) {
    if (Buffer.byteLength(JSON.stringify(encodeFields(state)), "utf8") > 850_000) throw new DraftStoreError("სურათების ჩანაწერი მეტისმეტად დიდია.");
    return this.write(this.cutPath(state.conversationId), { ...state, seal: recordSeal(`cuts:${this.uid}`, state) }, time);
  }
  // Every projectDrafts update must stamp updatedAt with the request time: the
  // rule demands it, and rewriting the old value was refused live (2026-10-07),
  // which failed the first real cut checkpoint after a paid read. The cut hash
  // excludes updatedAt, so the fresh stamp never invalidates a pending cut.
  protected draftWrite(stored: StoredDraft) {
    assertDraftSize(stored.draft);
    const fields = encodeFields(stored.draft);
    fields.createdAt = { timestampValue: stored.draft.createdAt };
    delete fields.updatedAt;
    return { update: { name: `${this.root}/projectDrafts/${stored.draft.id}`, fields }, currentDocument: { updateTime: stored.updateTime },
      updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }] };
  }
  async checkpointCuts(id: string, stored: StoredDraft, ledger: AssistantLedger, ledgerTime: string, cuts: PictureCut[], turnKey: string) {
    const state = await this.getCuts(id), previous = state.value.turnKey === turnKey ? state.value.turnCount : 0;
    if (state.value.cuts.some(c => c.status === "pending") || state.value.total + cuts.length > CUTS_PER_CONVERSATION || previous + cuts.length > CUTS_PER_TURN) throw new DraftStoreError("ამ საუბარში სურათების ზღვარს მივაღწიეთ. მიღებული სურათები შეამოწმეთ.");
    const next = { ...state.value, slug: stored.draft.slug, total: state.value.total + cuts.length, turnKey, turnCount: previous + cuts.length, draftHash: cutDraftHash(stored), cuts: [...state.value.cuts, ...cuts] };
    const value = sealLedger(this.uid, id, ledger);
    const result = await this.commit([this.write(this.path(id), value, ledgerTime), this.cutWrite(next, state.updateTime), this.draftWrite(stored)]);
    const draftResult = result.writeResults[2];
    return { value, updateTime: result.writeResults[0].updateTime, stored: { draft: { ...stored.draft, updatedAt: draftResult.transformResults?.[0]?.timestampValue ?? draftResult.updateTime }, updateTime: draftResult.updateTime }, cuts: next.cuts };
  }
  protected history(messages: MessageParam[], state: CutState, ledger: AssistantLedger) {
    if (!Array.isArray(messages) || messages.length > 150 || Buffer.byteLength(JSON.stringify(messages), "utf8") > 3_800_000) throw new DraftStoreError("საუბარი ვერ დადასტურდა.");
    const copy = structuredClone(messages), last = copy.at(-1);
    if (last?.role === "user" && Array.isArray(last.content)) {
      for (const block of last.content) if (block.type === "tool_result") {
        const cut = state.cuts.find(c => c.toolId === block.tool_use_id);
        if (cut?.result) { block.content = cut.result; if (JSON.parse(cut.result).ok === false) block.is_error = true; else delete block.is_error; }
      }
    }
    if (historyHash(copy) !== ledger.historyHash) {
      const check = state.checks?.find(c => c.status === "done" && c.historyBaseHash === historyHash(copy));
      if (check) { const repaired = appendCheckResult(copy, check, state.cuts); if (historyHash(repaired) === ledger.historyHash) return repaired; }
      throw new DraftStoreError("საუბრის წინა ნაწილი არ ემთხვევა. წაკითხვა არ დაწყებულა.");
    }
    return copy;
  }
  async syncCuts(id: string, messages: MessageParam[]) {
    const state = await this.getCuts(id), ledger = await this.getLedger(id);
    return { ...(await this.snapshot(id)), messages: this.history(messages, state.value, ledger.value) };
  }
  async assertNoPendingCuts(id: string) {
    const state = (await this.getCuts(id)).value;
    if (state.cuts.some(c => c.status === "pending")) throw new Error("ჯერ სურათების მომზადება დაასრულეთ ან გამოტოვეთ.");
    if (state.checks?.some(c => c.status === "running" && c.startedAt > Date.now() - 300_000)) throw new Error("სურათების შემოწმება ჯერ მიმდინარეობს.");
  }
  async beginPictureCheck(id: string, expected: string, turnKey: string, manual: boolean, messages: MessageParam[], now: number) {
    const state = await this.getCuts(id), stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id);
    const old = state.value.checks?.find(c => c.turnKey === turnKey);
    const turnCuts = state.value.cuts.filter(c => c.turnKey === turnKey && !c.recutOf);
    if (!turnCuts.length || turnCuts.some(c => c.status === "pending") || ledger.value.pending || ledger.value.closed || expected !== stored.updateTime
      || old && (!manual || old.manual || old.status === "done" || old.status === "running" && old.startedAt > now - 300_000)) throw new DraftStoreError("სურათების ეს შემოწმება უკვე დაწყებულია ან დასრულებულია.", 409);
    const history = this.history(messages, state.value, ledger.value), urls = projectPictureUrls(stored.draft);
    const cuts = turnCuts.filter(c => c.status === "applied" && urls.has(c.url));
    if (!cuts.length) throw new DraftStoreError("შესამოწმებელი სურათი აღარ არის.");
    const check: PictureCheck = { turnKey, status: "running", manual, startedAt: now, reason: "", cutIds: cuts.map(c => c.id), historyBaseHash: historyHash(history) };
    const next = { ...state.value, checks: [...(state.value.checks ?? []).filter(c => c.turnKey !== turnKey), check] };
    // The manifest CAS consumes the automatic attempt BEFORE counting/fetching,
    // so another tab/reload cannot start it twice even before the paid claim.
    await this.commit([this.cutWrite(next, state.updateTime), this.draftWrite(stored)]);
    return { stored: await this.drafts.getOwn(id), check, cuts, history };
  }
  async failPictureCheck(id: string, check: PictureCheck, reason: string) {
    const state = await this.getCuts(id);
    const current = state.value.checks?.find(c => c.turnKey === check.turnKey);
    if (current?.startedAt !== check.startedAt || current.status !== "running") return;
    await this.commit([this.cutWrite({ ...state.value, checks: state.value.checks!.map(c => c === current ? { ...c, status: "failed", reason } : c) }, state.updateTime)]);
  }
  async savePictureCheck(id: string, stored: StoredDraft, ledger: AssistantLedger, ledgerTime: string, check: PictureCheck, cuts: PictureCut[], recuts: PictureCut[]) {
    const state = await this.getCuts(id), current = state.value.checks?.find(c => c.turnKey === check.turnKey);
    if (current?.status !== "running" || current.startedAt !== check.startedAt || recuts.length > CUTS_PER_TURN || state.value.total + recuts.length > CUTS_PER_CONVERSATION) throw new DraftStoreError("სურათების შეთავაზება შეიცვალა.", 409);
    const next = { ...state.value, cuts: [...cuts, ...recuts], total: state.value.total + recuts.length, turnKey: hash({ check: check.turnKey }), turnCount: recuts.length, draftHash: cutDraftHash(stored),
      checks: state.value.checks!.map(c => c === current ? { ...check, status: "done" as const } : c) };
    const value = sealLedger(this.uid, id, ledger);
    await this.commit([this.write(this.path(id), value, ledgerTime), this.cutWrite(next, state.updateTime), this.draftWrite(stored)]);
    return this.snapshot(id);
  }
  async removePicture(id: string, expected: string, image: string) {
    await this.assertNoPendingCuts(id);
    const stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id);
    if (ledger.value.closed || ledger.value.pending || stored.updateTime !== expected) throw new DraftStoreError("სურათის შეთავაზება შეიცვალა.", 409);
    const outcome = removeDraftPicture(stored.draft, image);
    if (!outcome.result.ok) throw new DraftStoreError("სურათი ამ შეთავაზებაში აღარ არის.");
    await this.commit([this.draftWrite({ ...stored, draft: outcome.draft })]);
    return this.drafts.getOwn(id);
  }
  async confirmPictures(id: string, expected: string, drawings: DrawingConfirmation[], badImages: string[]) {
    await this.assertNoPendingCuts(id);
    const stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id), state = await this.getCuts(id);
    if (ledger.value.closed || ledger.value.pending || stored.updateTime !== expected || !Array.isArray(drawings) || !drawings.length || drawings.length > 200 || !Array.isArray(badImages)) throw new DraftStoreError("ნახაზების შეთავაზება შეიცვალა.", 409);
    const draft = structuredClone(stored.draft), seen = new Set<string>();
    for (const shown of drawings) {
      const flag = draft.drawingConfirmations.find(f => f.image === shown.image && f.block === shown.block && f.printedLabel === shown.printedLabel && f.proposedNumbers === shown.proposedNumbers && !f.confirmed);
      const cut = state.value.cuts.find(c => c.url === shown.image), status = pictureStatus(cut);
      const drawing = draft.project.layoutImages.find(d => d.image === shown.image && d.block === shown.block);
      if (!flag || !drawing || badImages.includes(flag.image) || !["ok", "recut"].includes(status) || seen.has(`${flag.image}/${flag.block}`)) throw new DraftStoreError("ამ ნახაზის ნომრები ცალკე გადაამოწმეთ.");
      seen.add(`${flag.image}/${flag.block}`); flag.confirmed = true; drawing.number = flag.proposedNumbers;
    }
    // One atomic office action; every drawing retains its own evidence record.
    await this.commit([this.draftWrite({ ...stored, draft })]);
    return this.drafts.getOwn(id);
  }
  private async editableCut(id: string, cutId: string, expected: string, allowStale = false) {
    const state = await this.getCuts(id), stored = await this.drafts.getOwn(id), ledger = await this.getLedger(id);
    const cut = state.value.cuts.find(c => c.id === cutId);
    if (!cut || cut.status !== "pending" || ledger.value.closed || ledger.value.pending || stored.updateTime !== expected
      || !allowStale && (state.value.draftHash !== cutDraftHash(stored) || cut.deliveryType !== (stored.draft.project.visibility === "vip" ? "authenticated" : "upload"))) throw new DraftStoreError("სურათის შეთავაზება შეიცვალა. თავიდან გადაამოწმეთ.", 409);
    return { state, stored, ledger, cut };
  }
  async ticketCut(id: string, cutId: string, expected: string, assets: CutAssets = cutAssets()) {
    const { state, cut } = await this.editableCut(id, cutId, expected);
    // Only an explicit completion after an interruption checks a known asset.
    // overwrite:false also prevents an unknown first upload from being replaced.
    const found = cut.uploadRequested ? await assets.find(cut) : null;
    if (!found) await this.commit([this.cutWrite({ ...state.value, cuts: state.value.cuts.map(c => c === cut ? { ...c, uploadRequested: true, ticketAt: Date.now() } : c) }, state.updateTime)]);
    return found ? { found: true } : { ticket: assets.ticket(cut) };
  }
  async finishCut(id: string, cutId: string, expected: string, messages: MessageParam[], input: { skip?: boolean; recover?: boolean; upload?: unknown }, assets: CutAssets = cutAssets()) {
    const { state, stored, ledger, cut } = await this.editableCut(id, cutId, expected, input.skip === true);
    const history = this.history(messages, state.value, ledger.value);
    let url = "", nextStored = stored, success = false;
    if (!input.skip) {
      if (!cut.uploadRequested) throw new DraftStoreError("ჯერ სურათი მოამზადეთ.");
      url = input.recover ? await assets.find(cut) ?? "" : assets.verify(cut, input.upload);
      if (!url) throw new DraftStoreError("ატვირთული სურათი ვერ მოიძებნა. ავტომატურად აღარ გამეორდება.");
      const outcome = applyPictureCut(stored.draft, cut.input, url);
      success = outcome.result.ok;
      if (success) nextStored = { ...stored, draft: outcome.draft };
    }
    const resultText = JSON.stringify(success ? { ok: true, cut_id: cut.id, url, source: cut.name, page: cut.page, purpose: cut.input.purpose, ...(cut.input.purpose === "drawing" ? { printed_label: cut.input.printed_label ?? "", office_confirmation_required: !!cut.input.number } : {}) }
      : { ok: false, cut_id: cut.id, message: input.skip ? "Office skipped this picture. Do not retry automatically." : "Picture could not be applied. Review the proposal; no automatic retry." });
    const last = history.at(-1);
    if (last?.role !== "user" || !Array.isArray(last.content)) throw new DraftStoreError("სურათის პასუხი ვერ მოიძებნა.");
    const resultBlock = last.content.find(b => b.type === "tool_result" && b.tool_use_id === cut.toolId);
    if (!resultBlock || resultBlock.type !== "tool_result") throw new DraftStoreError("სურათის პასუხი ვერ მოიძებნა.");
    resultBlock.content = resultText; if (!success) resultBlock.is_error = true; else delete resultBlock.is_error;
    const next = { ...state.value, draftHash: cutDraftHash(nextStored), cuts: state.value.cuts.map(c => c === cut ? { ...c, url, result: resultText, status: success ? "applied" as const : "skipped" as const } : c) };
    const value = sealLedger(this.uid, id, { ...ledger.value, historyHash: historyHash(history) });
    const committed = await this.commit([this.write(this.path(id), value, ledger.updateTime), this.cutWrite(next, state.updateTime), this.draftWrite(nextStored)]);
    const time = committed.writeResults[2].updateTime;
    return { stored: { draft: { ...nextStored.draft, updatedAt: committed.writeResults[2].transformResults?.[0]?.timestampValue ?? time }, updateTime: time }, ledger: value, cuts: next.cuts, messages: history };
  }
  async cleanupCuts(id?: string, assets?: CutAssets, deadline = Date.now() + 240_000) {
    const states: Version[] = id ? [await this.getCuts(id)] : (await this.request(`assistantCuts/${this.uid}:runQuery`, { structuredQuery: { from: [{ collectionId: "conversations" }] } }) ?? []).flatMap((row: { document?: { fields: Record<string, unknown>; updateTime: string } }) => {
      // A manifest this deployment cannot verify (an earlier key) is skipped,
      // never trusted: it used to fail the whole visit's cleanup.
      if (!row.document) return [];
      try { return [this.unpack(row.document, String(decodeFields(row.document.fields).conversationId))]; } catch { return []; }
    });
    const removed: string[] = [], failed: string[] = [];
    for (const state of states) {
      if (!state.updateTime) continue;
      const convo = state.value.conversationId;
      try {
        if (Date.now() > deadline - 20_000) { failed.push(convo); continue; }
        // Upload signatures live for one hour; five minutes also covers a
        // request already in flight. Keep tombstones eligible during that
        // window: https://cloudinary.com/documentation/authentication_signatures
        const recentTicket = (cut: PictureCut) => (cut.ticketAt ?? 0) > Date.now() - 65 * 60_000;
        if (!state.value.cuts.some(c => c.uploadRequested && c.status !== "published" && (c.status !== "deleted" || recentTicket(c)))) continue;
        const service = assets ?? cutAssets();
        const ledger = await this.getLedger(convo);
        if (ledger.value.pending) continue;
        const stored = await this.drafts.getOwn(convo).catch(error => { if (error instanceof DraftStoreError && error.status === 404) return null; throw error; });
        // Even if publication's final marker was lost, an actually published
        // picture must survive deletion. A failed live read leaves manifests
        // intact for the next visit rather than guessing that an asset is unused.
        const live = state.value.slug ? await this.drafts.getProject(state.value.slug).catch(error => { if (error instanceof DraftStoreError && error.status === 404) return null; throw error; }) : null;
        const liveUrls = live ? projectPictureUrls({ project: live.project }) : new Set<string>();
        const proposalUrls = !ledger.value.closed && stored ? projectPictureUrls(stored.draft) : new Set<string>();
        const next = structuredClone(state.value);
        for (const cut of next.cuts) {
          if (!cut.uploadRequested || cut.status === "published" || cut.status === "deleted" && !recentTicket(cut)) continue;
          if (Date.now() > deadline - 20_000) { failed.push(cut.id); continue; }
          if (cut.status === "deleted") {
            // An aborted browser upload can finish after the first deletion.
            // Keep checking this known original while its signed ticket can
            // still be used, so a late upload never becomes an untracked file.
            const late = await service.find(cut); if (!late) continue; cut.url = late;
          }
          if (cut.url && liveUrls.has(cut.url)) { cut.status = "published"; continue; }
          if (cut.url && proposalUrls.has(cut.url) || !ledger.value.closed && cut.status === "pending") continue;
          // A registration response can be lost before url is known. Look up
          // only that deterministic original to protect a published reference.
          if (!cut.url) { const found = await service.find(cut); if (found && liveUrls.has(found)) { cut.url = found; cut.status = "published"; continue; } }
          try { await service.delete(cut); cut.status = "deleted"; removed.push(cut.id); } catch { failed.push(cut.id); }
        }
        if (JSON.stringify(next) !== JSON.stringify(state.value)) await this.commit([this.cutWrite(next, state.updateTime)]);
      } catch { failed.push(convo); }
    }
    return { removed, failed };
  }
  override async snapshot(id: string) { const state = (await this.getCuts(id)).value; return { ...await super.snapshot(id), cuts: state.cuts, checks: state.checks ?? [] }; }
}
