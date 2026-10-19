import { bearerToken, verifyAdmin } from "@/lib/firebase/verify-admin";
import { AssistantCutStore as AssistantStore } from "@/lib/assistant/cut-store";
import { OfficeConversationStore } from "@/lib/assistant/office-store";
import { sdkModel } from "@/lib/assistant/model";
import { sdkFiles, stageSource, cleanupFiles } from "@/lib/assistant/files";
import { HistoryMismatchError, parseTurn, rebasedHistory, runTurn } from "@/lib/assistant/turn";
import { providerFailure } from "@/lib/assistant/provider-errors";
import { reviewedDraft } from "@/lib/assistant/confirm";
import { ConversationCeilingError, historyHash } from "@/lib/assistant/budget";
import { DraftStoreError } from "@/lib/firebase/project-drafts";
import type { PreparedSource, AssistantEvent } from "@/lib/assistant/types";
import { parsePictureCheck, runPictureCheck } from "@/lib/assistant/picture-check";
import { catalogueApartments, parseCatalogueDrawings } from "@/lib/assistant/catalogue-drawings";
import { photosWithAccess } from "@/lib/photo-access";

/** Auth precedes all reads and SDK construction. No paid retry/resume, URL
 * fetch or model-confirm action exists. The stream carries complete durable
 * checkpoints, with a heartbeat while the SDK collects finalMessage(). */
export const runtime = "nodejs";
export const maxDuration = 300;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
export async function GET(request: Request) {
  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) return json({ error: "ოფისის ანგარიშით შედით." }, admin.status);
    const store = new AssistantStore(admin.uid, bearerToken(request));
    const id = new URL(request.url).searchParams.get("id");
    const office = new OfficeConversationStore(admin.uid, bearerToken(request));
    if (id) {
      const shared = await office.readOffice(id, Number(new URL(request.url).searchParams.get("after") ?? 0));
      if (new URL(request.url).searchParams.has("after")) return json({ office: shared });
      return json(shared.row.ownerUid === admin.uid ? { ...await store.snapshot(id), office: shared } : { readOnly: true, office: shared });
    }
    return json({ conversations: await office.listOffice(), defaultCeiling: Number(process.env.ASSISTANT_CONVERSATION_CEILING_USD ?? 4) });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  const deadline = Date.now() + 280_000;
  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) return json({ error: "ოფისის ანგარიშით შედით." }, admin.status);
    if (Number(request.headers.get("content-length") ?? 0) > 4_000_000) return json({ error: "ფაილის ნაწილი მეტისმეტად დიდია." }, 413);
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > 4_000_000) return json({ error: "ფაილის ნაწილი მეტისმეტად დიდია." }, 413);
    const body = JSON.parse(text);
    const store = new AssistantStore(admin.uid, bearerToken(request));
    if (body.action === "share") {
      const revision = await new OfficeConversationStore(admin.uid, bearerToken(request)).share(body.id, admin.displayName || admin.email || "ოფისის თანამშრომელი", body.count, body.chunks, false, body.revision);
      return json({ shared: true, revision });
    }
    if (body.action === "create") {
      const result = await store.create({ slug: body.slug, visibility: body.visibility, kind: body.kind, ceiling: body.ceiling });
      await new OfficeConversationStore(admin.uid, bearerToken(request)).share(result.stored.draft.id, admin.displayName || admin.email || "ოფისის თანამშრომელი", 0, [], true);
      return json({ ...result, officeShared: true }, 201);
    }
    if (body.action === "cleanup") {
      const sources = await store.sources();
      const cleanup = { removed: [] as string[], failed: [] as string[] };
      for (const id of [...new Set(sources.map(s => (s as typeof s & { conversationId: string }).conversationId))]) {
        const ledger = await store.getLedger(id).catch(() => null);
        const candidates = sources.filter(s => (s as typeof s & { conversationId: string }).conversationId === id);
        if (!ledger?.value.closed && !candidates.some(s => s.createdAt < Date.now() - 86_400_000)) continue;
        const result = await cleanupFiles(store, sdkFiles(), { conversationId: id, ...(ledger?.value.closed ? {} : { olderThan: Date.now() - 86_400_000 }) });
        cleanup.removed.push(...result.removed); cleanup.failed.push(...result.failed);
      }
      const cuts = await store.cleanupCuts(undefined, undefined, deadline);
      return json({ removed: [...cleanup.removed, ...cuts.removed], failed: [...cleanup.failed, ...cuts.failed] });
    }
    const id = body.id;
    const { value: ledger, updateTime: ledgerTime } = await store.getLedger(id);
    if (body.action === "cut_sync") return json(await store.syncCuts(id, body.history));
    if (body.action === "delete") {
      await store.deleteConversation(id, body.updateTime);
      await new OfficeConversationStore(admin.uid, bearerToken(request)).deleteOffice(id);
      const sources = await store.ownSources(id);
      const files = sources.length ? await cleanupFiles(store, sdkFiles(), { conversationId: id }) : { removed: [], failed: [] }, cuts = await store.cleanupCuts(id, undefined, deadline);
      return json({ deleted: true, removed: [...files.removed, ...cuts.removed], failed: [...files.failed, ...cuts.failed] });
    }
    if (body.action === "close" || body.action === "complete") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს. დასრულებას დაელოდეთ.");
      if (body.action === "complete") await store.assertNoPendingCuts(id);
      await store.putLedger(id, { ...ledger, closed: true, ...(body.action === "complete" ? { published: true } : {}) }, ledgerTime);
      const sources = await store.ownSources(id);
      const files = sources.length ? await cleanupFiles(store, sdkFiles(), { conversationId: id }) : { removed: [], failed: [] }, cuts = await store.cleanupCuts(id, undefined, deadline);
      return json({ closed: true, removed: [...files.removed, ...cuts.removed], failed: [...files.failed, ...cuts.failed] });
    }
    if (body.action === "limit") {
      if (ledger.pending || ledger.closed || typeof body.ceiling !== "number" || !Number.isFinite(body.ceiling) || body.ceiling < 1 || body.ceiling > 100 || body.ceiling * 1_000_000 < ledger.spent + ledger.reserved) throw new Error("ხარჯის ზღვარი ვერ შეიცვლება. შეამოწმეთ მიმდინარე ხარჯი.");
      return json({ ledger: (await store.putLedger(id, { ...ledger, ceiling: Math.round(body.ceiling * 1_000_000) }, ledgerTime)).value });
    }
    if (body.action === "abandon") {
      if (!ledger.pending || ledger.pendingAt > Date.now() - 300_000) throw new Error("წაკითხვა ჯერ შეიძლება მიმდინარეობდეს. ხუთი წუთის შემდეგ გადაამოწმეთ.");
      return json({ ledger: (await store.putLedger(id, { ...ledger, pending: "", pendingAt: 0 }, ledgerTime)).value });
    }
    if (ledger.closed) throw new Error("ეს საუბარი დახურულია.");
    if (body.action === "rebase") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      await store.assertNoPendingCuts(id);
      if (typeof body.historyHash !== "string" || !/^[a-f0-9]{64}$/.test(body.historyHash)) throw new Error("საუბარი განაახლეთ და შეტყობინება ხელახლა გააგზავნეთ.");
      const office = new OfficeConversationStore(admin.uid, bearerToken(request)), transcript: { role: "user" | "assistant"; text: string }[] = [];
      let shared = await office.readOffice(id);
      transcript.push(...shared.transcript);
      let after = shared.next;
      for (; after !== undefined && transcript.length < 2000;) {
        const page = await office.readOffice(id, after); transcript.push(...page.transcript);
        if (page.next !== undefined && page.next <= after) throw new Error("საუბარი სრულად ვერ ჩაიტვირთა. განაახლეთ და კვლავ სცადეთ.");
        after = page.next;
      }
      if (after !== undefined || Buffer.byteLength(JSON.stringify(transcript)) > 2_000_000) throw new Error("საუბარი მეტისმეტად გრძელია. შეთავაზება შენარჩუნებულია; დამატებითი სამუშაოსთვის ახალი საუბარი გახსენით და დაწერეთ პროექტის სახელი და რა შეიცვალოს.");
      shared = { ...shared, transcript, next: undefined };
      // A free preflight precedes sharing the new office message. Preserve a
      // matching paid history/cache; only missing/stale history is rebuilt.
      // The conditional ledger write rejects a concurrent paid claim without
      // resetting spending, call count, reservations or a closed ledger.
      const messages = body.historyHash === ledger.historyHash ? undefined : rebasedHistory(transcript);
      const saved = messages ? await store.putLedger(id, { ...ledger, historyHash: historyHash(messages), cacheTokens: 0, cacheAt: 0, cacheHash: "", cacheMessages: 0 }, ledgerTime) : { value: ledger };
      return json({ ...await store.snapshot(id), ...(messages ? { messages } : {}), ledger: saved.value, office: shared });
    }
    if (body.action === "picture_check") {
      const { action, ...payload } = body; void action;
      return json(await runPictureCheck(parsePictureCheck(payload), store, sdkModel(), AbortSignal.any([request.signal, AbortSignal.timeout(240_000)])));
    }
    if (body.action === "cut_ticket") return json(await store.ticketCut(id, body.cutId, body.updateTime));
    if (body.action === "cut_finish") return json(await store.finishCut(id, body.cutId, body.updateTime, body.history, { skip: body.skip === true, recover: body.recover === true, upload: body.upload }));
    if (body.action === "cut_cleanup") return json(await store.cleanupCuts(id, undefined, deadline));
    await store.assertNoPendingCuts(id);
    if (body.action === "catalogue_drawings") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      const drawings = parseCatalogueDrawings(body.drawings);
      const apartments = await catalogueApartments(drawings, AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]));
      return json(await store.drafts.linkCatalogue(id, body.updateTime, { apartments, drawings }));
    }
    if (body.action === "picture_remove") return json({ stored: await store.removePicture(id, body.updateTime, body.image) });
    if (body.action === "drawings_confirm") return json({ stored: await store.confirmPictures(id, body.updateTime, body.drawings, body.badImages) });
    if (body.action === "configure") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      // A VIP/public switch copies the proposal's pictures into the new access
      // first, as the project editor does (2026-10-19), instead of refusing.
      const visibility = body.input?.visibility, current = visibility === "vip" || visibility === "public" ? (await store.drafts.getOwn(id)).draft.project : null;
      const photos = current ? await photosWithAccess([current.image, ...current.gallery.map(g => g.src), ...current.plans.map(p => p.planImage), ...current.layoutImages.map(d => d.image)].filter(Boolean), visibility) : {};
      return json({ stored: await store.drafts.configureNew(id, body.updateTime, body.input, photos) });
    }
    if (body.action === "stage") {
      const stored = await store.drafts.getOwn(id);
      const { text, ...source } = await stageSource(store, sdkFiles(), id, body.source as PreparedSource, stored.draft.project.visibility);
      void text;
      return json({ source });
    }
    if (body.action === "drawing") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      return json({ stored: await store.drafts.confirmDrawing(id, body.updateTime, body.drawing) });
    }
    if (body.action === "prepare_confirm") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      return json(await reviewedDraft(store.drafts, id, body.updateTime));
    }
    if (body.action === "confirm_edit") {
      if (ledger.pending) throw new Error("წაკითხვა ჯერ მიმდინარეობს.");
      const { stored } = await reviewedDraft(store.drafts, id, body.updateTime);
      if (stored.draft.kind !== "edit") throw new Error("ეს ცვლილებების შეთავაზება არ არის.");
      await store.drafts.applyEdit(stored.draft, stored.updateTime);
      await store.putLedger(id, { ...ledger, closed: true, published: true }, ledgerTime);
      const sources = await store.ownSources(id);
      const files = sources.length ? await cleanupFiles(store, sdkFiles(), { conversationId: id }) : { removed: [], failed: [] }, cuts = await store.cleanupCuts(id, undefined, deadline);
      return json({ applied: true, removed: [...files.removed, ...cuts.removed], failed: [...files.failed, ...cuts.failed] });
    }
    if (body.action !== "turn") return json({ error: "მოთხოვნა არასწორია." }, 400);
    const { action, ...payload } = body; void action;
    const input = parseTurn(payload);
    const encoder = new TextEncoder();
    let connected = true;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, request.signal, AbortSignal.timeout(240_000)]);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (event: AssistantEvent) => { if (connected) { try { controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); } catch { connected = false; abort.abort(); } } };
        const started = Date.now();
        const heartbeat = setInterval(() => send({ type: "progress", message: `იკითხება · ${Math.floor((Date.now() - started) / 1000)} წმ` }), 2000);
        // A failure before the paid call used to reach the office as one
        // generic line, which hid the token-count refusal of 2026-10-06. Our
        // own Georgian refusals are meant for the office and pass through;
        // anything else stays generic on screen and is logged by status and
        // message only (SDK messages carry no key or document content).
        void Promise.resolve().then(() => runTurn(input, store, sdkModel(), send, signal, () => Date.now(), deadline)).catch((error: unknown) => {
          if (error instanceof ConversationCeilingError) return send({ type: "error", code: "ceiling", message: error.message });
          if (error instanceof HistoryMismatchError) return send({ type: "error", code: "history", message: error.message });
          const message = error instanceof Error ? error.message : "";
          const forOffice = /[Ⴀ-ჿ]/u.test(message);
          if (!forOffice) console.error("assistant turn failed before inference:", (error as { status?: number })?.status ?? "", message.slice(0, 300));
          send({ type: "error", message: forOffice ? message : providerFailure(error) });
        }).finally(() => {
          clearInterval(heartbeat); if (connected) { controller.close(); connected = false; }
        });
      },
      cancel() { connected = false; abort.abort(); },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-accel-buffering": "no" } });
  } catch (error) { return failure(error); }
}
function failure(error: unknown) {
  // Never expose SDK error bodies, document contents, service URLs or keys.
  // Log the message alone (no request body): a refused live edit returned a
  // generic office line and left no trace of which call failed (2026-10-07).
  console.error("assistant route failed:", error instanceof DraftStoreError ? error.status : "", error instanceof Error ? error.message.slice(0, 300) : "");
  return json({ error: error instanceof Error && /[Ⴀ-ჿ]/u.test(error.message) ? error.message : "პროექტი ან ხარჯი ვერ განახლდა. განაახლეთ და გადაამოწმეთ; წაკითხვა აღარ გამეორდება." }, error instanceof DraftStoreError ? error.status : 400);
}
