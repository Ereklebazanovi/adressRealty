import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Message, MessageParam } from "@anthropic-ai/sdk/resources/messages";
import { applyPictureCut, cutGeometry, paddedCutBox, parseCutInput, CUT_PAGE_TOOL, type PictureCut, type CutState } from "../lib/assistant-cuts";
import { cloudinaryImage, createProjectDraft, setUnits, setPlanNames } from "../lib/project-draft";
import { historyHash, recordSeal } from "../lib/assistant/budget";
import { runTurn } from "../lib/assistant/turn";
import { requestFor } from "../lib/assistant/model";
import type { AssistantEvent, StagedSource } from "../lib/assistant/types";
process.env.ANTHROPIC_API_KEY = "not-a-real-model-key";
for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "cut-test";
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "cut-test";
process.env.CLOUDINARY_API_KEY = "mock-key"; process.env.CLOUDINARY_API_SECRET = "mock-secret";
const { AssistantCutStore } = await import("../lib/assistant/cut-store");
const { cutAssets } = await import("../lib/assistant/cut-assets");
const { mockAssistantRest } = await import("./helpers/assistant-rest");
const source: StagedSource = { id: "a".repeat(64), partId: "page-1", name: "Cinema City Price List.pdf", origin: "drop", kind: "pdf", mediaType: "application/pdf", page: 1, rows: 15, fileId: "file_visual", hash: "b".repeat(64), createdAt: Date.now(), pdfPage: true };
const photo = { source_id: source.id, box: { x: 0.2, y: 0.2, width: 0.3, height: 0.3 }, purpose: "photo" as const, kind: "interior" as const, main: false };
const drawing = { source_id: source.id, box: { x: .371, y: .371, width: .188, height: .165 }, purpose: "drawing" as const, areaSqm: 56.1, block: "", number: "401", printed_label: "401 46.2 m²" };
const sign = (id: string, version = 1) => ({ public_id: id, version, signature: createHash("sha1").update(`public_id=${id}&version=${version}mock-secret`).digest("hex") });
const response = (inputs: unknown[], names = inputs.map(() => "cut_page_picture")): Message => ({ type: "message", id: "mock-response", role: "assistant", model: "claude-opus-5-5", stop_reason: "tool_use", stop_sequence: null, content: [{ type: "thinking", thinking: "mock reasoning", signature: "unchanged-signature" }, ...inputs.map((input, i) => ({ type: "tool_use" as const, id: `cut-tool-${i}`, name: names[i], input, caller: { type: "direct" as const } }))], usage: { input_tokens: 100, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } as Message);
async function harness() {
  const net = mockAssistantRest(), store = new AssistantCutStore("broker", "mock-token"), created = await store.create({ slug: "cinema-city" });
  await store.saveSource({ ...source, conversationId: created.stored.draft.id });
  const assets = cutAssets(), uploaded = new Map<string, string>(), deleted: string[] = [];
  const service = { ...assets, find: async (cut: PictureCut) => uploaded.get(cut.publicId) ?? null, delete: async (cut: PictureCut) => { deleted.push(cut.publicId); uploaded.delete(cut.publicId); } };
  let calls = 0;
  const run = async (inputs: unknown[], history: MessageParam[] = [], continuation = false, names?: string[]) => {
    const stored = await store.drafts.getOwn(created.stored.draft.id), events: AssistantEvent[] = [];
    await runTurn({ id: stored.draft.id, updateTime: stored.updateTime, history, text: continuation ? "" : "სურათები დაამატეთ", sourceIds: continuation ? [] : [source.id], continuation, nonce: crypto.randomUUID() }, store, { count: async () => 6000, final: async () => { calls++; const r = response(inputs, names); for (const b of r.content) if (b.type === "tool_use") b.id = `${calls}-${b.id}`; return r; } }, e => { events.push(e); }, AbortSignal.timeout(5000));
    const checkpoint = events.find(e => e.type === "checkpoint"); assert.ok(checkpoint?.type === "checkpoint", JSON.stringify(events)); return checkpoint;
  };
  return { net, store, created, service, uploaded, deleted, run, get calls() { return calls; } };
}
test("only drawings pad 4%; photo and plan boxes stay exact, with bounded canvases", () => {
  assert.deepEqual(paddedCutBox({ x: 0, y: .97, width: .03, height: .03 }, "drawing"), { x: 0, y: .9299999999999999, width: .07, height: .07000000000000006 });
  const exact = { x: .1, y: .2, width: .6, height: .6 };
  for (const purpose of ["photo", "plan"] as const) {
    assert.deepEqual(paddedCutBox(exact, purpose), exact);
    const g = cutGeometry(1920, 1080, exact, purpose);
    assert.deepEqual(g.box, exact);
  }
  for (const [w, h] of [[1920, 1080], [1080, 1920], [40000, 30000]]) {
    const g = cutGeometry(w, h, { x: .1, y: .2, width: .6, height: .6 }, "drawing"); assert.ok(g.width <= 4096 && g.height <= 4096 && g.width * g.height <= 12_000_000); assert.ok(g.scale <= 300 / 72);
  }
  for (const box of [{ x: -1, y: 0, width: .1, height: .1 }, { x: 0, y: 0, width: NaN, height: .1 }, { x: 1, y: 0, width: .1, height: .1 }, { x: 0, y: 0, width: 0, height: .1 }]) assert.throws(() => paddedCutBox(box, "drawing"));
  assert.throws(() => parseCutInput({ ...drawing, printed_label: "Apartment 402" })); assert.throws(() => parseCutInput({ ...photo, confirmed: true }));
});
test("assistant adds exactly one cut tool; originals reject transformations, signatures, queries and foreign URL hosts", () => {
  assert.equal(requestFor([]).tools!.length, 14); assert.equal(CUT_PAGE_TOOL.name, "cut_page_picture");
  assert.ok(cloudinaryImage("https://res.cloudinary.com/test/image/authenticated/v123/address-realty/projects/a.jpg"));
  for (const url of ["https://res.cloudinary.com/test/image/upload/c_crop,w_400/v1/a.jpg", "https://res.cloudinary.com/test/image/authenticated/s--abc--/v1/a.jpg", "https://res.cloudinary.com/test/image/upload/v1/a.jpg?x=1", "https://res.cloudinary.com.evil/test/image/upload/v1/a.jpg", "https://res.cloudinary.com/test/image/upload/v1/a%2Fb.jpg"]) assert.equal(cloudinaryImage(url), false);
});
test("one mocked call checkpoints owner-bound cuts, complete thinking and usage then stops inference", async () => {
  const h = await harness(); try {
    const checkpoint = await h.run([drawing]); assert.equal(checkpoint.continue, false); assert.equal(checkpoint.cuts!.length, 1); assert.equal(checkpoint.ledger.calls, 1); assert.equal(h.calls, 1);
    assert.equal((checkpoint.messages[1].content as { signature: string }[])[0].signature, "unchanged-signature");
    const cut = checkpoint.cuts![0]; assert.ok(cut.publicId.includes(`/broker/${h.created.stored.draft.id}/`)); assert.equal(cut.uploadRequested, false);
    await assert.rejects(h.run([photo], checkpoint.messages), /სურათების/); assert.equal(h.calls, 1);
    const ledgerText = JSON.stringify(h.net.read(`assistantUsage/broker/conversations/${h.created.stored.draft.id}`)); assert.doesNotMatch(ledgerText, /Cinema|401|box|picture|publicId/);
    assert.ok(h.net.writes.at(-1)!.length === 3, "proposal, cut manifest and usage seal commit atomically");
  } finally { h.net.restore(); }
});
test("foreign, unseen, text-only and ordinary image pages cannot yield cuts", async () => {
  for (const change of [{ id: "c".repeat(64) }, { kind: "text", mediaType: "text/plain", fileId: null, text: "source text" }, { kind: "image", mediaType: "image/jpeg", pdfPage: false }]) {
    const h = await harness(); try {
      await h.store.removeSource(source.id); await h.store.saveSource({ ...source, ...change, conversationId: h.created.stored.draft.id } as StagedSource & { conversationId: string });
      const stored = await h.store.drafts.getOwn(h.created.stored.draft.id), events: AssistantEvent[] = [];
      await runTurn({ id: stored.draft.id, updateTime: stored.updateTime, history: [], sourceIds: change.id ? [change.id] : [source.id], text: "სურათი", continuation: false, nonce: "invalid" }, h.store, { count: async () => 1000, final: async () => response([photo]) }, e => { events.push(e); }, AbortSignal.timeout(3000));
      const c = events.find(e => e.type === "checkpoint"); assert.ok(c?.type === "checkpoint"); assert.equal(c.cuts, undefined); assert.equal(c.continue, false);
    } finally { h.net.restore(); }
  }
  const h = await harness(); try {
    const stored = await h.store.drafts.getOwn(h.created.stored.draft.id), events: AssistantEvent[] = [];
    await runTurn({ id: stored.draft.id, updateTime: stored.updateTime, history: [], sourceIds: [], text: "სურათი", continuation: false, nonce: "unseen" }, h.store, { count: async () => 1000, final: async () => response([photo]) }, e => { events.push(e); }, AbortSignal.timeout(3000));
    assert.equal((await h.store.getCuts(stored.draft.id)).value.total, 0);
  } finally { h.net.restore(); }
});
test("40-cut turn and 200-cut conversation limits refuse excess without ending existing proposals or resetting counts", async () => {
  const h = await harness(); try {
    const c = await h.run(Array.from({ length: 41 }, () => photo)); assert.equal(c.cuts!.length, 40); assert.equal(c.continue, false);
    const last = c.messages.at(-1)!.content as { is_error?: boolean }[]; assert.equal(last.filter(b => b.is_error).length, 1);
    const state = (await h.store.getCuts(h.created.stored.draft.id)).value;
    const old = Array.from({ length: 199 }, (_, i) => ({ ...state.cuts[0], id: String(i).padStart(64, "0"), toolId: `old-${i}`, status: "deleted" as const }));
    const seeded: CutState = { ...state, cuts: old, total: 199, turnCount: 0, turnKey: "e".repeat(64) };
    h.net.put(`assistantCuts/broker/conversations/${state.conversationId}`, { ...seeded, seal: recordSeal("cuts:broker", seeded) });
    const ledger = await h.store.getLedger(state.conversationId); await h.store.putLedger(state.conversationId, { ...ledger.value, historyHash: historyHash([]) }, ledger.updateTime);
    const next = await h.run([photo, photo]); assert.equal(next.cuts!.length, 200); assert.equal((next.messages.at(-1)!.content as { is_error?: boolean }[]).filter(b => b.is_error).length, 1); assert.equal(next.ledger.closed, false);
  } finally { h.net.restore(); }
});
test("continuations retain the office turn's 40-cut allowance; a later office message starts a fresh allowance", async () => {
  const h = await harness(); try {
    const c = await h.run(Array.from({ length: 40 }, () => photo)), id = h.created.stored.draft.id;
    const state = (await h.store.getCuts(id)).value, finished = { ...state, cuts: state.cuts.map(c => ({ ...c, status: "skipped" as const })) };
    h.net.put(`assistantCuts/broker/conversations/${id}`, { ...finished, seal: recordSeal("cuts:broker", finished) });
    const continuation = await h.run([photo], c.messages, true); assert.equal(continuation.cuts, undefined); assert.equal(continuation.continue, false); assert.equal((await h.store.getCuts(id)).value.total, 40);
    const next = await h.run([photo], continuation.messages); assert.equal(next.cuts!.length, 41); assert.equal((await h.store.getCuts(id)).value.turnCount, 1);
  } finally { h.net.restore(); }
});
test("ordinary media tools cannot invent an assistant-cut original before authenticated registration", async () => {
  const h = await harness(); try {
    const forged = `https://res.cloudinary.com/cut-test/image/upload/v1/address-realty/projects/assistant/broker/${h.created.stored.draft.id}/unknown.jpg`;
    const c = await h.run([{ photos: [{ src: forged, kind: "interior" }] }], [], false, ["add_photos"]);
    assert.equal(c.stored.draft.project.gallery.length, 0); assert.equal((c.messages.at(-1)!.content as { is_error?: boolean }[])[0].is_error, true);
  } finally { h.net.restore(); }
});
test("signed completion applies only the exact original, preserves numeric evidence and requires a separate office confirmation", async () => {
  const h = await harness(); try {
    const c = await h.run([drawing]), cut = c.cuts![0], id = h.created.stored.draft.id;
    const ticket = await h.store.ticketCut(id, cut.id, c.stored.updateTime, h.service); assert.equal(ticket.ticket!.publicId, cut.publicId); assert.equal(ticket.ticket!.overwrite, false);
    await assert.rejects(h.store.finishCut(id, cut.id, c.stored.updateTime, c.messages, { upload: { ...sign(cut.publicId), public_id: "foreign" } }, h.service));
    const result = await h.store.finishCut(id, cut.id, c.stored.updateTime, c.messages, { upload: sign(cut.publicId) }, h.service);
    assert.equal(result.stored.draft.project.layoutImages[0].number, ""); assert.equal(result.stored.draft.project.layoutImages[0].areaSqm, 56.1); assert.equal(result.stored.draft.drawingConfirmations[0].printedLabel, "401 46.2 m²"); assert.equal(result.stored.draft.drawingConfirmations[0].confirmed, false);
    assert.equal(result.ledger.spent, c.ledger.spent); assert.equal(result.ledger.calls, 1);
    const flag = result.stored.draft.drawingConfirmations[0];
    const confirmed = await h.store.drafts.confirmDrawing(id, result.stored.updateTime, { image: flag.image, block: flag.block, numbers: flag.proposedNumbers, printedLabel: flag.printedLabel }); assert.equal(confirmed.draft.project.layoutImages[0].number, "401");
    assert.ok(h.net.writes.flat().every(w => !JSON.stringify(w).includes('/documents/projects/')), "only private records written");
  } finally { h.net.restore(); }
});
test("lost upload and completion responses recover explicitly without a new upload or model call; forged history is refused", async () => {
  const h = await harness(); try {
    const c = await h.run([photo]), cut = c.cuts![0], id = h.created.stored.draft.id;
    await h.store.ticketCut(id, cut.id, c.stored.updateTime, h.service);
    h.uploaded.set(cut.publicId, h.service.verify(cut, sign(cut.publicId)));
    assert.equal((await h.store.ticketCut(id, cut.id, c.stored.updateTime, h.service)).found, true);
    const completed = await h.store.finishCut(id, cut.id, c.stored.updateTime, c.messages, { recover: true }, h.service);
    const reopened = await h.store.syncCuts(id, c.messages); assert.deepEqual(reopened.messages, completed.messages); assert.equal(reopened.ledger.historyHash, historyHash(reopened.messages)); assert.equal(h.calls, 1);
    const forged = structuredClone(c.messages); forged[0].content = "forged prefix"; await assert.rejects(h.store.syncCuts(id, forged));
  } finally { h.net.restore(); }
});
test("stale proposals and access changes refuse cut completion, while explicit skipping safely releases the pending result", async () => {
  const h = await harness(); try {
    const c = await h.run([photo]), cut = c.cuts![0], id = h.created.stored.draft.id;
    const changed = await h.store.drafts.configureNew(id, c.stored.updateTime, { visibility: "vip" });
    await assert.rejects(h.store.ticketCut(id, cut.id, changed.updateTime, h.service));
    const skipped = await h.store.finishCut(id, cut.id, changed.updateTime, c.messages, { skip: true }, h.service); assert.equal(skipped.cuts[0].status, "skipped"); assert.equal(skipped.stored.draft.project.visibility, "vip");
    await h.store.assertNoPendingCuts(id);
  } finally { h.net.restore(); }
});
test("VIP cuts use authenticated original tickets and cannot be registered from a foreign signature", async () => {
  const h = await harness(); try {
    await h.store.drafts.configureNew(h.created.stored.draft.id, h.created.stored.updateTime, { visibility: "vip" });
    const c = await h.run([photo]), cut = c.cuts![0]; assert.equal(cut.deliveryType, "authenticated");
    const ticket = await h.store.ticketCut(h.created.stored.draft.id, cut.id, c.stored.updateTime, h.service); assert.equal(ticket.ticket!.deliveryType, "authenticated");
    assert.throws(() => h.service.verify(cut, { ...sign(cut.publicId), signature: "a".repeat(40) }));
    const result = await h.store.finishCut(h.created.stored.draft.id, cut.id, c.stored.updateTime, c.messages, { upload: sign(cut.publicId) }, h.service); assert.match(result.cuts[0].url, /\/authenticated\/v1\//);
  } finally { h.net.restore(); }
});
test("deletion removes unused and unknown uploads but preserves actually published cuts even when the publication marker was lost", async () => {
  const h = await harness(); try {
    const c = await h.run([photo, photo]), id = h.created.stored.draft.id;
    for (const cut of c.cuts!) { await h.store.ticketCut(id, cut.id, c.stored.updateTime, h.service); h.uploaded.set(cut.publicId, h.service.verify(cut, sign(cut.publicId))); }
    const first = await h.store.finishCut(id, c.cuts![0].id, c.stored.updateTime, c.messages, { recover: true }, h.service);
    h.net.put("projects/cinema-city", first.stored.draft.project);
    await h.store.deleteConversation(id, first.stored.updateTime);
    const cleanup = await h.store.cleanupCuts(id, h.service); assert.equal(cleanup.removed.length, 1); assert.deepEqual(h.deleted, [c.cuts![1].publicId]);
    const state = (await h.store.getCuts(id)).value; assert.equal(state.total, 2); assert.equal(state.cuts[0].status, "published"); assert.equal(state.cuts[1].status, "deleted");
    assert.equal((await h.store.getLedger(id)).value.calls, 1); assert.equal((await h.store.cleanupCuts(id, h.service)).removed.length, 0);
  } finally { h.net.restore(); }
});
test("failed media deletions retain their manifests and only the broker's own assets are eligible", async () => {
  const h = await harness(); try {
    const c = await h.run([photo]), id = h.created.stored.draft.id;
    await h.store.ticketCut(id, c.cuts![0].id, c.stored.updateTime, h.service);
    await h.store.deleteConversation(id, c.stored.updateTime);
    const cleanup = await h.store.cleanupCuts(undefined, { ...h.service, delete: async () => { throw new Error("mock outage"); } }); assert.equal(cleanup.failed.length, 1); assert.equal((await h.store.getCuts(id)).value.cuts[0].status, "pending");
    const stranger = new AssistantCutStore("other-broker", "mock-token"); assert.equal((await stranger.cleanupCuts(undefined, h.service)).removed.length, 0);
  } finally { h.net.restore(); }
});
test("a late unknown upload remains tracked after initial deletion until its signed ticket expires", async () => {
  const h = await harness(); try {
    const c = await h.run([photo]), id = h.created.stored.draft.id, cut = c.cuts![0];
    await h.store.ticketCut(id, cut.id, c.stored.updateTime, h.service); await h.store.deleteConversation(id, c.stored.updateTime);
    await h.store.cleanupCuts(id, h.service); assert.equal((await h.store.getCuts(id)).value.cuts[0].status, "deleted");
    h.uploaded.set(cut.publicId, h.service.verify(cut, sign(cut.publicId)));
    const later = await h.store.cleanupCuts(id, h.service); assert.equal(later.removed.length, 1); assert.equal(h.uploaded.has(cut.publicId), false); assert.equal((await h.store.getCuts(id)).value.total, 1);
  } finally { h.net.restore(); }
});
test("a better cut replaces the prior private drawing and resets number confirmation; plan pictures retain names, ids and badges", () => {
  const original = createProjectDraft({ id: "cut", ownerUid: "broker", slug: "cinema-city", now: new Date().toISOString() });
  const old = "https://res.cloudinary.com/test/image/upload/v1/old.jpg", fresh = "https://res.cloudinary.com/test/image/upload/v1/new.jpg";
  const first = applyPictureCut(original, drawing, old).draft;
  first.project.layoutImages[0].number = "401"; first.drawingConfirmations[0].confirmed = true;
  const replacement = applyPictureCut(first, { ...drawing, replace_image: old }, fresh); assert.equal(replacement.result.ok, true); assert.equal(replacement.draft.project.layoutImages.length, 1); assert.equal(replacement.draft.project.layoutImages[0].number, ""); assert.equal(replacement.draft.drawingConfirmations[0].confirmed, false);
  let plans = setUnits(original, { mode: "merge", units: [{ number: "403", block: "", floor: 4, areaSqm: 39.5, plan: "Petite Studio", priceUsd: 206000, status: "available", views: [] }] }).draft;
  const name = { ka: "Petite Studio", en: "Petite Studio", ru: "Petite Studio", tr: "Petite Studio", az: "Petite Studio" };
  plans = setPlanNames(plans, { plans: [{ boardPlan: "Petite Studio", name, planImage: "", badges: ["seaView"] }] }).draft;
  const chosen = applyPictureCut(plans, { source_id: source.id, box: photo.box, purpose: "plan", boardPlan: "Petite Studio" }, fresh); assert.equal(chosen.result.ok, true); assert.equal(chosen.draft.project.plans[0].id, plans.project.plans[0].id); assert.deepEqual(chosen.draft.project.plans[0].badges, ["seaView"]); assert.deepEqual(chosen.draft.project.plans[0].name, name);
});
test("rule paths stay owner-scoped and caps cannot be reset; browser keeps rendered bytes locally before requesting an upload", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), client = readFileSync(new URL("../components/admin/assistant-admin.tsx", import.meta.url), "utf8");
  assert.match(rules, /match \/assistantCuts\/\{uid\}\/conversations\/\{conversationId\}/); assert.match(rules, /request\.resource\.data\.total <= 200/); assert.match(rules, /request\.resource\.data\.turnCount <= 40/);
  assert.ok(client.indexOf("[cut.id]: { file }") < client.indexOf('action: "cut_ticket"')); assert.match(client, /action: "cut_sync"/); assert.match(client, /resumePictures\(true\)/);
});

test("no tool schema the model receives combines alternatives at its top level", () => {
  // The API refuses oneOf/anyOf/allOf at the top of input_schema; the cut tool
  // shipped with one and every turn failed before inference (2026-10-07).
  for (const tool of requestFor([{ role: "user", content: "x" }]).tools ?? []) {
    const schema = (tool as { input_schema?: Record<string, unknown> }).input_schema ?? {};
    for (const key of ["oneOf", "anyOf", "allOf"]) assert.equal(key in schema, false, `${(tool as { name: string }).name}.${key}`);
  }
  assert.equal("anyOf" in CUT_PAGE_TOOL.input_schema, false);
  // The per-purpose requirements now live in code: a photo without its kind is still refused.
  assert.throws(() => parseCutInput({ source_id: "a".repeat(64), box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 }, purpose: "photo" }));
});
