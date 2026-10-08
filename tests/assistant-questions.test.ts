import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createProjectDraft, startEdit, draftToPublishable } from "../lib/project-draft";
import { pictureNotice, questionChoices, pictureQuestion } from "../lib/assistant-questions";
import { reviewOf } from "../lib/assistant-review";
import { parseProjectDoc } from "../lib/projects";
import { runTurn } from "../lib/assistant/turn";
for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "cut-test";
process.env.ANTHROPIC_API_KEY = "mock-question-sealing-key";
const { AssistantStore } = await import("../lib/assistant/store");
const { decodeFields } = await import("../lib/firebase/projects-read");
const { mockAssistantRest } = await import("./helpers/assistant-rest");

test("picture questions preserve old media and permit factual edits; other questions still block in Georgian", () => {
  assert.equal(pictureQuestion({ id: "unlisted-areas", question: "სურათზე ბინის ფართობი რამდენია?", answer: null }), false);
  const f = JSON.parse(readFileSync(new URL("./fixtures/project-drafts/tbilisi-acres.json", import.meta.url), "utf8"));
  const base = { project: parseProjectDoc("tbilisi-acres", decodeFields(f.projects.fields)), units: decodeFields(f.availability.fields).units as import("../lib/availability").AvailabilityUnit[], fileName: "prices.pdf", projectUpdateTime: f.projects.updateTime, boardUpdateTime: f.availability.updateTime };
  const draft = startEdit(createProjectDraft({ id: "questions", ownerUid: "broker", slug: "tbilisi-acres", now: "2026-10-08T10:00:00Z" }), base).draft;
  draft.questions.push({ id: "drawing-area-labels", question: "ძველი ნახაზები შევცვალოთ?", answer: null });
  draft.project.image = "https://res.cloudinary.com/demo/image/upload/v1/new-main.jpg";
  draft.project.layoutImages.push({ image: "https://res.cloudinary.com/demo/image/upload/v1/new-drawing.jpg", areaSqm: 42, block: "", number: "406" });
  draft.drawingConfirmations.push({ image: draft.project.layoutImages.at(-1)!.image, block: "", proposedNumbers: "406", printedLabel: "406", confirmed: false });
  const prepared = draftToPublishable(draft);
  assert.equal(prepared.project.image, base.project.image);
  assert.deepEqual(prepared.project.layoutImages, base.project.layoutImages);
  assert.equal(prepared.problems.length, 0);
  assert.equal(reviewOf(draft).canConfirm, true);
  draft.questions.push({ id: "handover", question: "რომელ კვარტალში ჩაბარდება?", answer: null });
  assert.equal(reviewOf(draft).canConfirm, false);
  assert.ok(reviewOf(draft).blockers.includes("რომელ კვარტალში ჩაბარდება?"));
  assert.ok(reviewOf(draft).blockers.every(b => !b.includes("Office question:")));
  assert.deepEqual(questionChoices(draft.questions[0]), ["ძველი ნახაზები დარჩეს", "ნახაზები შევცვალოთ"]);
});

test("free answer writes only the owned draft with a version lock, and reaches the next counted request before any inference", async () => {
  const net = mockAssistantRest(), store = new AssistantStore("broker", "mock-token");
  try {
    const created = await store.create(), id = created.stored.draft.id;
    net.put(`projectDrafts/${id}`, { ...created.stored.draft, questions: [{ id: "date", question: "რომელ წელს?", answer: null }] });
    const before = await store.drafts.getOwn(id), spending = net.read(`assistantUsage/broker/conversations/${id}`), start = net.writes.length;
    const answered = await store.drafts.answerQuestion(id, before.updateTime, "date", "2028 წელი");
    assert.equal(answered.draft.questions[0].answer, "2028 წელი");
    assert.deepEqual(answered.draft.project, before.draft.project);
    assert.deepEqual(net.read(`assistantUsage/broker/conversations/${id}`), spending);
    assert.ok(net.writes.slice(start).every(writes => writes.every(w => JSON.stringify(w).includes(`/projectDrafts/${id}`))));
    await assert.rejects(() => store.drafts.answerQuestion(id, before.updateTime, "date", "2029"), /შეიცვალა/);
    await assert.rejects(() => store.drafts.answerQuestion(id, answered.updateTime, "unknown", "yes"));
    await assert.rejects(() => store.drafts.answerQuestion(id, answered.updateTime, "date", "x".repeat(2001)));
    await assert.rejects(() => new AssistantStore("other-broker", "mock-token").drafts.answerQuestion(id, answered.updateTime, "date", "2029"));
    let counted = 0, inferred = 0;
    await assert.rejects(() => runTurn({ id, updateTime: answered.updateTime, history: [], text: "გააგრძელეთ", sourceIds: [], continuation: false, nonce: "next" }, store,
      { count: async request => { counted++; assert.ok(JSON.stringify(request.messages).includes("2028 წელი")); throw new Error("stop before spending"); }, final: async () => { inferred++; throw new Error("must not infer"); } }, () => {}, AbortSignal.timeout(5000)), /stop before spending/);
    assert.equal(counted, 1); assert.equal(inferred, 0); assert.deepEqual(net.read(`assistantUsage/broker/conversations/${id}`), spending);
  } finally { net.restore(); }
});

test("failed picture-check notice appears once per office turn across retries and reloads", () => {
  let result = pictureNotice([], [], "turn-1", "სურათები შეუმოწმებელია.", true);
  for (let i = 0; i < 3; i++) result = pictureNotice(structuredClone(result.transcript), structuredClone(result.seen), "turn-1", "სურათები შეუმოწმებელია.", true);
  assert.equal(result.transcript.length, 1);
  result = pictureNotice(result.transcript, result.seen, "turn-2", "სურათები შეუმოწმებელია.", true);
  assert.equal(result.transcript.length, 2);
  result = pictureNotice(result.transcript, result.seen, "turn-1", "შემოწმება დასრულდა.", false);
  assert.equal(result.transcript.length, 3);
});

test("actual applyEdit preserves every published picture with an open picture question while applying facts and unavailable stock", async () => {
  // Pin 5350cda at the writer boundary, not just the preview reducer: the
  // former wrote draft.project.plans after the other pictures were restored.
  const f = JSON.parse(readFileSync(new URL("./fixtures/project-drafts/tbilisi-acres.json", import.meta.url), "utf8"));
  const net = mockAssistantRest(), store = new AssistantStore("broker", "mock-token");
  try {
    const published = parseProjectDoc("tbilisi-acres", decodeFields(f.projects.fields));
    net.put("projects/tbilisi-acres", published);
    net.put("availability/tbilisi-acres", decodeFields(f.availability.fields));
    const created = await store.create(), snapshot = await store.drafts.getProject("tbilisi-acres");
    const draft = startEdit(created.stored.draft, snapshot).draft;
    const replacement = "https://res.cloudinary.com/demo/image/upload/v1/replacement.jpg";
    draft.project.image = replacement;
    draft.project.gallery = [{ src: replacement, kind: "exterior" }];
    draft.project.layoutImages = [{ image: replacement, areaSqm: 42, block: "", number: "" }];
    draft.project.plans = draft.project.plans.map(plan => ({ ...plan, planImage: replacement }));
    draft.project.handover = { year: 2030, quarter: 4 };
    draft.units[0] = { ...draft.units[0], status: "unavailable" };
    draft.questions = [{ id: "drawing-area-labels", question: "ძველი ნახაზები შევცვალოთ?", answer: null },
      { id: "handover", question: "რომელ კვარტალში ჩაბარდება?", answer: null }];
    net.put(`projectDrafts/${draft.id}`, draft);
    const stored = await store.drafts.getOwn(draft.id);
    const ledger = net.read(`assistantUsage/broker/conversations/${draft.id}`);
    const answered = await store.drafts.answerQuestion(draft.id, stored.updateTime, "handover", "2030 წლის მეოთხე კვარტალი");
    assert.equal(answered.draft.questions[0].answer, null);
    assert.equal(reviewOf(answered.draft).canConfirm, true);
    const { ProjectDraftStore } = await import("../lib/firebase/project-drafts");
    await new ProjectDraftStore({ uid: "broker", token: "mock-token" }, async () => {}).applyEdit(answered.draft, answered.updateTime);
    const applied = net.read("projects/tbilisi-acres") as typeof published;
    assert.equal(applied.image, published.image);
    assert.deepEqual(applied.gallery, published.gallery);
    assert.deepEqual(applied.layoutImages, published.layoutImages);
    assert.deepEqual(applied.plans, published.plans);
    assert.deepEqual(applied.motion, published.motion);
    assert.deepEqual(applied.handover, { year: 2030, quarter: 4 });
    assert.equal((net.read("availability/tbilisi-acres") as { units: { status: string }[] }).units[0].status, "unavailable");
    assert.deepEqual(net.read(`assistantUsage/broker/conversations/${draft.id}`), ledger);
  } finally { net.restore(); }
});
