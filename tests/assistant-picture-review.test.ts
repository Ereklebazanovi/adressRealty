import test from "node:test";
import assert from "node:assert/strict";
import { pictureFixture } from "./helpers/picture-check-fixture";
import { parsePictureVerdicts, pictureStatus } from "../lib/assistant-picture-review";
import { reservation, initialLedger } from "../lib/assistant/budget";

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
    const refused = await h.review([], { tokens: 100000 }); assert.equal(refused.failed, true); assert.equal(h.calls, 0); assert.equal(refused.ledger.calls, 1);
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
test("hard check cap prices cache writes, conversation ceiling and 25 calls before inference", () => {
  process.env.ANTHROPIC_API_KEY = "mock-picture-key";
  const q = reservation(initialLedger(), [], 20000, 0, Date.now(), 500000); assert.ok(q.reserve <= 500000); assert.ok(q.reserve >= 20000 * 8);
  assert.throws(() => reservation({ ...initialLedger(), calls: 25 }, [], 100, 0, Date.now(), 500000));
  assert.throws(() => reservation({ ...initialLedger(), spent: 3999999 }, [], 100, 0, Date.now(), 500000));
});
