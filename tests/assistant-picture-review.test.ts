import test from "node:test";
import assert from "node:assert/strict";
import { pictureFixture } from "./helpers/picture-check-fixture";
import { parsePictureVerdicts, pictureStatus } from "../lib/assistant-picture-review";
import { pictureCheckReservation, initialLedger, historyHash } from "../lib/assistant/budget";
import { pictureCheckRequest, pictureCheckOutputTokens } from "../lib/assistant/picture-check-request";
import { asBlocks } from "../lib/assistant/model";
import type { PictureCut } from "../lib/assistant-cuts";

test("one check applies all verdicts, locks recut targets, preserves separate confirmation and repairs a lost response", async () => {
  const h = await pictureFixture(); try {
    const before = await h.store.snapshot(h.id), originalHistory = structuredClone(h.history), cuts = before.cuts;
    await h.store.drafts.confirmDrawing(h.id, before.stored.updateTime, { image: cuts[0].url, block: "", numbers: "401", printedLabel: "401" });
    const r = await h.review(cuts.map((c, i) => ({ cut_id: c.id, verdict: ["recut", "ok", "doubtful", "remove"][i], reason: "სურათი გადასამოწმებელია", ...(i === 0 ? { box: { x: .3, y: .25, width: .4, height: .4 } } : {}) })));
    assert.equal(r.checks[0].status, "done"); assert.equal(h.calls, 1); assert.equal(r.ledger.calls, 2); assert.equal(r.ledger.spent - before.ledger.spent, 2400);
    assert.equal(r.stored.draft.project.layoutImages.length, 3); assert.equal(r.cuts.length, 5);
    const recut = r.cuts.at(-1)!; assert.equal(recut.input.replace_image, cuts[0].url); assert.equal(recut.sourceId, cuts[0].sourceId); assert.equal(recut.page, 1);
    assert.deepEqual({ ...recut.input, box: cuts[0].input.box, replace_image: undefined }, { ...cuts[0].input, replace_image: undefined });
    const recovered = await h.store.syncCuts(h.id, originalHistory); assert.deepEqual(recovered.messages, h.history);
    const finished = await h.finish(recut); assert.equal(finished.stored.draft.drawingConfirmations.find(f => f.image === finished.cuts.at(-1)!.url)!.confirmed, false); assert.equal(pictureStatus(finished.cuts.at(-1)), "recut");
    await assert.rejects(h.review([], { manual: false })); await assert.rejects(h.review([], { manual: true })); assert.equal(h.calls, 1);
    const flags = finished.stored.draft.drawingConfirmations;
    await assert.rejects(h.store.confirmPictures(h.id, finished.stored.updateTime, flags, []));
    const allowed = flags.filter(f => [cuts[1].url, finished.cuts.at(-1)!.url].includes(f.image));
    await assert.rejects(h.store.confirmPictures(h.id, finished.stored.updateTime, allowed, [cuts[1].url]));
    const confirmed = await h.store.confirmPictures(h.id, finished.stored.updateTime, allowed, []);
    assert.equal(confirmed.draft.drawingConfirmations.filter(f => f.confirmed).length, 2);
    const removed = await h.store.removePicture(h.id, confirmed.updateTime, cuts[2].url); assert.equal(removed.draft.project.layoutImages.length, 2);
    assert.equal((await h.store.getCuts(h.id)).value.total, 5); assert.equal((await h.store.getLedger(h.id)).value.calls, 2);
    const spending = JSON.stringify(h.net.read(`assistantUsage/broker/conversations/${h.id}`)); assert.doesNotMatch(spending, /401|Cinema|reason|image|verdict/);
    assert.doesNotMatch(JSON.stringify(r.messages), /registered-image-bytes|base64|s--/);
  } finally { h.net.restore(); }
});
test("cost refusal makes zero paid calls; failed checks have only one explicit retry and keep unknown usage reserved", async () => {
  const h = await pictureFixture(1, true); try {
    const cuts = (await h.store.snapshot(h.id)).cuts;
    const refused = await h.review([], { tokens: 200000 }); assert.equal(refused.failed, true); assert.equal(h.calls, 0); assert.equal(refused.ledger.calls, 1);
    await assert.rejects(h.review([])); assert.equal(h.counted, 1);
    const retry = await h.review(cuts.map(c => ({ cut_id: c.id, verdict: "ok", reason: "სრულად ჩანს" })), { manual: true, fail: true });
    assert.equal(retry.unknown, true); assert.ok(retry.ledger.reserved > 0 && retry.ledger.reserved <= 500000); assert.equal(h.calls, 1);
    await assert.rejects(h.review([], { manual: true }));
  } finally { h.net.restore(); }
});
test("truncated, partial, foreign and retargeting verdicts execute no mutations", async () => {
  const h = await pictureFixture(1); try {
    const cuts = (await h.store.snapshot(h.id)).cuts;
    for (const value of [{ verdicts: [] }, { verdicts: [{ cut_id: "foreign", verdict: "ok", reason: "კარგია" }] }, { verdicts: [{ cut_id: cuts[0].id, verdict: "recut", reason: "კარგია", number: "999", box: { x: 0, y: 0, width: .5, height: .5 } }] }]) assert.throws(() => parsePictureVerdicts(value, cuts));
    const r = await h.review([{ cut_id: cuts[0].id, verdict: "remove", reason: "სხვა სურათია" }], { stop: "max_tokens" });
    assert.equal(r.failed, true); assert.equal(r.stored.draft.project.layoutImages.length, 1); assert.equal(r.cuts[0].review, undefined);
  } finally { h.net.restore(); }
});
test("standalone check reserves fresh input and the full verdict allowance under both caps before inference", () => {
  const output = pictureCheckOutputTokens(35), cold = initialLedger();
  // A thinking floor: 3 cuts once got 1,024 tokens and were cut off mid-verdict.
  assert.equal(output, 10000); assert.equal(pictureCheckOutputTokens(1), 3200); assert.equal(pictureCheckOutputTokens(3), 3600); assert.equal(pictureCheckOutputTokens(40), 10000);
  assert.throws(() => pictureCheckOutputTokens(0)); assert.throws(() => pictureCheckOutputTokens(41));
  const q = pictureCheckReservation(cold, 50000, output); assert.equal(q.reserve, 430000); assert.equal(q.maxOutput, 10000);
  assert.deepEqual(pictureCheckReservation({ ...cold, cacheTokens: 77225, cacheAt: Date.now(), cacheHash: "old-chat-prefix", cacheMessages: 1 }, 50000, output), q);
  assert.throws(() => pictureCheckReservation(cold, 100000, output));
  assert.throws(() => pictureCheckReservation({ ...cold, calls: 25 }, 100, output));
  assert.throws(() => pictureCheckReservation({ ...cold, spent: cold.ceiling - q.reserve + 1 }, 50000, output));
  assert.throws(() => pictureCheckReservation({ ...cold, pending: "another-call" }, 100, output));
  assert.throws(() => pictureCheckReservation(cold, 50000, output, 200000));
});
test("35-cut standalone request includes only three bound visual pages, once each, and registered derivatives", async () => {
  const h = await pictureFixture(1); try {
    const snapshot = await h.store.snapshot(h.id), base = snapshot.cuts[0], now = Date.now();
    const sources = [1, 2, 15].map((page, i) => ({ ...h.source, id: String(i + 1).repeat(64), partId: `page-${page}`, fileId: `file-${i}`, page, createdAt: now,
      ...(i === 2 ? { kind: "image" as const, mediaType: "image/jpeg" as const, name: "Presentation.pdf" } : {}) }));
    const cuts: PictureCut[] = Array.from({ length: 35 }, (_, i) => {
      const source = sources[i < 15 ? 0 : i < 30 ? 1 : 2];
      return { ...base, id: (i + 1).toString(16).padStart(64, "0"), sourceId: source.id, sourcePartId: source.partId, page: source.page, name: source.name,
        input: i < 30 ? { ...base.input, source_id: source.id, replace_image: "private-replacement-url" }
          : { source_id: source.id, box: base.input.box, purpose: "plan", boardPlan: `Plan ${i}` } };
    });
    let fetched = 0;
    const request = await pictureCheckRequest(cuts, [...sources, { ...h.source, fileId: "unrelated-expired-file", createdAt: 0 }], snapshot.stored.draft,
      { ...h.assets, reviewImage: async cut => { assert.equal(cut.id, cuts[fetched++].id); return h.assets.reviewImage(cut, AbortSignal.timeout(5000)); } }, AbortSignal.timeout(5000), now);
    const blocks = asBlocks(request.messages[0].content);
    assert.deepEqual(blocks.flatMap(b => (b.type === "image" || b.type === "document") && b.source.type === "file" ? [b.source.file_id] : []), ["file-0", "file-1", "file-2"]);
    assert.equal(blocks.filter(b => b.type === "image" && b.source.type === "base64").length, 35); assert.equal(fetched, 35);
    assert.equal(request.messages.length, 1); assert.equal(request.messages[0].role, "user"); assert.equal(request.max_tokens, 10000);
    assert.deepEqual(request.tools?.map(t => "name" in t ? t.name : ""), ["review_picture_cuts"]); assert.deepEqual(request.output_config, { effort: "low" });
    assert.doesNotMatch(JSON.stringify(request), /unrelated-expired-file|private-replacement-url|cache_control|tool_result|tool_use|thinking"\s*,/);
    const alias = { ...sources[0], id: "f".repeat(64), partId: "alias" };
    const aliasRequest = await pictureCheckRequest([cuts[0], { ...cuts[0], sourceId: alias.id, sourcePartId: alias.partId, input: { ...cuts[0].input, source_id: alias.id } }], [sources[0], alias], snapshot.stored.draft, h.assets, AbortSignal.timeout(5000), now);
    assert.equal(asBlocks(aliasRequest.messages[0].content).filter(b => b.type === "document").length, 1);
  } finally { h.net.restore(); }
});
test("missing, stale, nonvisual or mismatched source pages fail before fetching any derivative", async () => {
  const h = await pictureFixture(1); try {
    const { cuts, stored } = await h.store.snapshot(h.id), now = Date.now(); let fetched = 0;
    const assets = { ...h.assets, reviewImage: async () => { fetched++; throw new Error("must not fetch"); } };
    for (const sources of [[], [{ ...h.source, fileId: null }], [{ ...h.source, kind: "text" as const }], [{ ...h.source, kind: "image" as const, pdfPage: false }],
      [{ ...h.source, createdAt: now - 86400000 }], [{ ...h.source, page: 2 }], [{ ...h.source, partId: "different" }]]) {
      await assert.rejects(pictureCheckRequest(cuts, sources, stored.draft, assets, AbortSignal.timeout(5000), now));
    }
    await assert.rejects(pictureCheckRequest([{ ...cuts[0], input: { ...cuts[0].input, source_id: "f".repeat(64) } }], [h.source], stored.draft, assets, AbortSignal.timeout(5000), now));
    assert.equal(fetched, 0);
  } finally { h.net.restore(); }
});
test("standalone success and failures preserve the ordinary conversation cache and sealed history", async () => {
  for (const outcome of ["success", "unknown", "truncated"] as const) {
    const h = await pictureFixture(1); try {
      h.history.push({ role: "user", content: "registered-chat-secret" });
      const version = await h.store.getLedger(h.id), cache = { cacheAt: Date.now() - 60000, cacheTokens: 77225, cacheHash: "a".repeat(64), cacheMessages: 1 };
      await h.store.putLedger(h.id, { ...version.value, ...cache, historyHash: historyHash(h.history) }, version.updateTime);
      const cuts = (await h.store.snapshot(h.id)).cuts;
      const r = await h.review([{ cut_id: cuts[0].id, verdict: "ok", reason: "სრულად ჩანს" }], { fail: outcome === "unknown", stop: outcome === "truncated" ? "max_tokens" : "tool_use" });
      assert.deepEqual(Object.fromEntries(Object.keys(cache).map(k => [k, r.ledger[k as keyof typeof r.ledger]])), cache);
      assert.equal(r.ledger.historyHash, historyHash(r.messages)); assert.equal(r.ledger.calls, version.value.calls + 1);
      if (outcome === "unknown") assert.ok(r.ledger.reserved > 0);
      else { assert.equal(r.ledger.reserved, 0); assert.equal(r.ledger.spent - version.value.spent, 2400); }
    } finally { h.net.restore(); }
  }
});
