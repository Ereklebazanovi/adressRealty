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
