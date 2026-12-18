import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { Message, MessageParam, Usage } from "@anthropic-ai/sdk/resources/messages";
import { usageMicroUsd } from "../lib/ai-import";
import { createProjectDraft, draftSummary, startEdit, setProjectFacts, setDraftVisibility, draftToPublishable } from "../lib/project-draft";
import { dispatchDraftTool, PROJECT_DRAFT_TOOLS, type DraftToolCall } from "../lib/project-draft-tools";
import { parseProjectDoc } from "../lib/projects";
import { initialLedger, reservation, cachePrefixHash, historyHash, settledLedger, sealLedger, verifyLedger, ConversationCeilingError } from "../lib/assistant/budget";
import { FILE_PART_TOKEN_ESTIMATE, THINKING_BINDING_BETA, THINKING_BLOCK_TOKEN_ESTIMATE, requestFor, sdkModel, type AssistantModel } from "../lib/assistant/model";
import { ASSISTANT_SYSTEM, officeQuestion, officeReply } from "../lib/assistant/prompt";
import { cleanupFiles, parseSource, sourceBlocks, stageSource, type FileStore, type FileService } from "../lib/assistant/files";
import { HistoryMismatchError, rebasedHistory, runTurn, type TurnInput, type TurnStore } from "../lib/assistant/turn";
import { reviewedDraft } from "../lib/assistant/confirm";
import type { AssistantEvent, AssistantLedger, PreparedSource, StagedSource } from "../lib/assistant/types";
import { reviewOf, officeError, hasProposal, missingLanguages } from "../lib/assistant-review";
import { messageHistoryHash, unsupportedFile, readEvents, prepareDroppedFile, readingFilesExpired } from "../lib/assistant-client";
import { PDFDocument } from "pdf-lib";

// The entire paid boundary is replaced, including count/stream/file operations.
// Any accidental unmocked fetch below throws rather than reaching a service.
process.env.ANTHROPIC_API_KEY = "assistant-test-key-not-a-real-secret";
for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "assistant-test";
const { decodeFields } = await import("../lib/firebase/projects-read");
const { ProjectDraftStore, encodeFields } = await import("../lib/firebase/project-drafts");
const { AssistantStore } = await import("../lib/assistant/store");
const route = await import("../app/api/admin/assistant/route");
const fixture = JSON.parse(readFileSync(new URL("./fixtures/project-drafts/tbilisi-acres.json", import.meta.url), "utf8"));
const snapshot = { project: parseProjectDoc("tbilisi-acres", decodeFields(fixture.projects.fields)), units: decodeFields(fixture.availability.fields).units as import("../lib/availability").AvailabilityUnit[],
  fileName: "prices.pdf", projectUpdateTime: fixture.projects.updateTime, boardUpdateTime: fixture.availability.updateTime };
const now = 1_791_260_000_000;
const empty = () => createProjectDraft({ id: "conversation", ownerUid: "broker", slug: "tbilisi-acres", now: new Date(now).toISOString() });
const usage = (changes: Partial<Usage> = {}): Usage => ({ input_tokens: 100, output_tokens: 80, cache_creation_input_tokens: 6000, cache_read_input_tokens: 0,
  cache_creation: { ephemeral_1h_input_tokens: 6000, ephemeral_5m_input_tokens: 0 }, inference_geo: null, output_tokens_details: null, server_tool_use: null, service_tier: "standard", ...changes });
const message = (content: Message["content"], stop_reason: Message["stop_reason"] = "end_turn", u = usage()): Message => ({ id: "msg_mock", type: "message", role: "assistant", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage: u, container: null, stop_details: null, diagnostics: null });
const officeText = "რომელ კვარტალში დასრულდება პროექტი?";
const tool = (name: string, input: unknown, id = "tool_1"): Message["content"][number] => ({ type: "tool_use", id, name, input, caller: { type: "direct" } });
function turnHarness(responses: Message[], edit = false, initial?: ReturnType<typeof empty>) {
  let stored = { draft: initial ?? (edit ? startEdit(empty(), snapshot).draft : empty()), updateTime: "version-1" };
  let ledger = initialLedger(), version = 0, paid = 0, counts = 0;
  const inputs: ReturnType<typeof requestFor>[] = [], events: AssistantEvent[] = [];
  const store: TurnStore = {
    drafts: { getOwn: async () => structuredClone(stored), apply: async (_id, expected, calls) => {
      assert.equal(expected, stored.updateTime); const result = await dispatchDraftTool(stored.draft, calls[0], { getProject: async () => snapshot, listProjects: async () => [snapshot] });
      if (result.result.ok) stored = { draft: result.draft, updateTime: `version-${++version + 1}` };
      return { ...stored, results: [result.result] };
    } },
    getLedger: async () => ({ value: structuredClone(ledger), updateTime: `ledger-${version}` }),
    ownSources: async () => [],
    claim: async (_id, old, _expected, nonce, reserve) => { ledger = { ...old, calls: old.calls + 1, reserved: old.reserved + reserve, pending: nonce, pendingAt: now }; return { value: structuredClone(ledger), updateTime: "claimed" }; },
    putLedger: async (_id, value) => { ledger = value; return { value: structuredClone(value), updateTime: "settled" }; },
  };
  const model: AssistantModel = { count: async () => { counts++; return 6200; }, final: async request => { paid++; inputs.push(request); const response = responses.shift(); if (!response) throw new Error("mock timeout"); return response; } };
  const run = async (overrides: Partial<TurnInput> = {}) => runTurn({ id: "conversation", updateTime: stored.updateTime, history: [], text: officeText, sourceIds: [], continuation: false, nonce: `turn-${paid + 1}`, ...overrides }, store, model, event => { events.push(event); }, AbortSignal.timeout(2000), () => now);
  return { store, model, events, inputs, run, get stored() { return stored; }, get ledger() { return ledger; }, get paid() { return paid; }, get counts() { return counts; }, set ledger(v: AssistantLedger) { ledger = v; } };
}
function fileHarness() {
  const all: (StagedSource & { conversationId: string })[] = [], uploads: string[] = [], deletes: string[] = [];
  const store: FileStore = { sources: async () => [...all], ownSources: async id => all.filter(s => s.conversationId === id), saveSource: async s => { all.push(s); }, removeSource: async id => { const i = all.findIndex(s => s.id === id); if (i >= 0) all.splice(i, 1); } };
  const service: FileService = { upload: async (_bytes, name) => { uploads.push(name); return `file_${uploads.length}`; }, delete: async id => { deletes.push(id); } };
  return { all, uploads, deletes, store, service };
}
const photo = "https://res.cloudinary.com/test/image/upload/v1/photo.jpg";
const source = (overrides: Partial<PreparedSource> = {}): PreparedSource => ({ id: "page-1", origin: "drop", name: "brochure.pdf", page: 1, rows: 0, kind: "pdf", mediaType: "application/pdf", data: Buffer.from("%PDF-mocked").toString("base64"), ...overrides });

test("mixed cache TTLs price 1-hour writes at $8/M, 5-minute writes at $5/M, reads at $0.20/M without double charging", () => {
  assert.equal(usageMicroUsd({ input_tokens: 1000, output_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 1000,
    cache_creation: { ephemeral_1h_input_tokens: 1000, ephemeral_5m_input_tokens: 1000 } }), 37_200);
  assert.equal(usageMicroUsd({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1000, cache_read_input_tokens: 1 }), 5000.2);
  assert.equal(usageMicroUsd({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1000, cache_read_input_tokens: 0,
    cache_creation: { ephemeral_1h_input_tokens: 1000, ephemeral_5m_input_tokens: 0 } }), 8000);
});
test("recent reported prefix reserves read price, stale/nonmatching prefixes reserve full input; 55-minute boundary is exclusive", () => {
  const history: MessageParam[] = [{ role: "user", content: "evidence" }], next: MessageParam[] = [...history, { role: "assistant", content: "reply" }, { role: "user", content: "next" }];
  const ledger = { ...initialLedger(), cacheAt: now - 54 * 60_000, cacheHash: cachePrefixHash(history), cacheMessages: 1, cacheTokens: 100_000, spent: 3_400_000 };
  const quote = reservation(ledger, next, 100_100, 150, now);
  assert.equal(quote.cached, 100_000); assert.equal(quote.maxOutput, 16_000); assert.equal(quote.reserve, 340_920);
  assert.equal(reservation({ ...ledger, cacheAt: now - 55 * 60_000, spent: 0 }, next, 100_100, 150, now).cached, 0);
  assert.equal(reservation({ ...ledger, spent: 0 }, [{ role: "user", content: "changed evidence" }], 100_100, 150, now).cached, 0);
});
test("default ceiling is $4, output is 16000 through 150 rows and 32768 only above 150, headroom can shorten output", () => {
  const ledger = initialLedger(); assert.equal(ledger.ceiling, 4_000_000);
  assert.equal(reservation(ledger, [], 100, 150, now).maxOutput, 16_000);
  assert.equal(reservation(ledger, [], 100, 151, now).maxOutput, 32_768);
  assert.equal(reservation({ ...ledger, spent: 3_940_000 }, [], 100, 0, now).maxOutput, 2954);
  assert.throws(() => reservation({ ...ledger, spent: 3_990_000 }, [], 100, 0, now));
});
test("a cold prefix reserves the full 1-hour cache-write bill, including maximum output and unknown usage", () => {
  const ledger = initialLedger(), quote = reservation(ledger, [], 100_000, 151, now);
  const fullUsage = { ...usage(), input_tokens: 0, output_tokens: quote.maxOutput, cache_creation_input_tokens: 100_000, cache_read_input_tokens: 0,
    cache_creation: { ephemeral_1h_input_tokens: 100_000, ephemeral_5m_input_tokens: 0 } };
  assert.ok(quote.reserve >= usageMicroUsd(fullUsage));
  const claimed = { ...ledger, reserved: quote.reserve, pending: "cold-call" };
  const known = settledLedger(claimed, quote.reserve, fullUsage, [], [], now);
  assert.equal(known.reserved, 0); assert.ok(known.spent <= quote.reserve); assert.ok(known.spent <= known.ceiling);
  const unknown = settledLedger(claimed, quote.reserve, null, [], [], now);
  assert.ok(unknown.reserved >= usageMicroUsd(fullUsage)); assert.equal(unknown.pending, "");
});
test("a cold cache write that cannot fit the conversation ceiling stops before claiming or inference", async () => {
  const h = turnHarness([]);
  h.ledger = { ...h.ledger, spent: 3_200_000 };
  h.model.count = async () => 100_000;
  await assert.rejects(h.run(), ConversationCeilingError);
  assert.equal(h.paid, 0); assert.equal(h.ledger.calls, 0); assert.equal(h.ledger.reserved, 0);
});
test("a plain Georgian question with a follow-up sentence or em dash is recorded without a paid repair", async () => {
  for (const question of ["C403-ის სწორი ფართობი რომელია? გთხოვთ, წყარო მიუთითოთ.", "C403-ის ფართობი — 66.9 თუ 85.4?"]) {
    const h = turnHarness([message([tool("ask_office", { id: "c403-area", question })], "tool_use")]);
    await h.run();
    assert.equal(h.paid, 1); assert.equal(h.stored.draft.questions.length, 1);
    assert.equal(h.stored.draft.questions[0].question, officeReply(question));
    assert.equal(h.stored.draft.questions[0].answer, null);
    const checkpoint = h.events.find(event => event.type === "checkpoint") as Extract<AssistantEvent, { type: "checkpoint" }>;
    const content = checkpoint.messages.at(-1)!.content;
    const result = (Array.isArray(content) ? content : []).find(block => block.type === "tool_result");
    assert.ok(result && result.type === "tool_result");
    assert.equal(JSON.parse(result.content as string).ok, true);
  }
});
test("ceiling, 25-call limit and active claim stop before model inference", async () => {
  for (const change of [{ spent: 3_999_999 }, { calls: 25 }, { pending: "previous" }, { closed: true }]) {
    const h = turnHarness([]); h.ledger = { ...h.ledger, ...change }; await assert.rejects(h.run()); assert.equal(h.paid, 0);
  }
});
test("seals refuse resets, another owner/conversation, and remain valid with Firestore key reordering", () => {
  const sealed = sealLedger("broker", "conversation", initialLedger());
  verifyLedger("broker", "conversation", Object.fromEntries(Object.entries(sealed).reverse()) as AssistantLedger);
  assert.throws(() => verifyLedger("other", "conversation", sealed));
  assert.throws(() => verifyLedger("broker", "other", sealed));
  assert.throws(() => verifyLedger("broker", "conversation", { ...sealed, spent: 1 }));
});
test("SDK uses adaptive thinking, medium effort, 12 draft tools plus a cut tool, finalMessage streaming and a stable 1-hour prefix", async () => {
  const history: MessageParam[] = [{ role: "user", content: "file" }], original = structuredClone(history);
  const request = requestFor(history);
  assert.equal(request.model, "claude-opus-5-5"); assert.deepEqual(request.thinking, { type: "adaptive" }); assert.equal(request.output_config?.effort, "medium");
  assert.deepEqual(request.tools?.map(t => "name" in t ? t.name : "unknown"), [...PROJECT_DRAFT_TOOLS.map(t => t.name), "cut_page_picture", "review_picture_cuts"]); assert.deepEqual(history, original);
  assert.equal((request.system as { cache_control: { ttl: string } }[])[0].cache_control.ttl, "1h");
  let streamed = 0, finalized = 0;
  const sdk = sdkModel({ messages: { countTokens: async () => ({ input_tokens: 100 }), stream: () => { streamed++; return { finalMessage: async () => { finalized++; return message([{ type: "text", text: officeText, citations: null }]); } }; } } } as unknown as Parameters<typeof sdkModel>[0]);
  assert.equal(await sdk.count(request, AbortSignal.timeout(1000)), 100);
  await sdk.final(request, AbortSignal.timeout(1000)); assert.equal(streamed, 1); assert.equal(finalized, 1);
  assert.match(readFileSync(new URL("../lib/assistant/model.ts", import.meta.url), "utf8"), /maxRetries: 0/);
});
test("token counting never sends Files API sources and prices each staged part conservatively", async () => {
  // The live endpoint answered 400 "File sources are not supported in the
  // token counting endpoint" on the first real conversation (2026-10-06).
  const files: MessageParam[] = [{ role: "user", content: [
    { type: "document", source: { type: "file", file_id: "file_a" } },
    { type: "image", source: { type: "file", file_id: "file_b" } },
    { type: "text", text: "Cinema City" },
  ] }];
  let counted: { thinking?: unknown; betas?: string[] } | null = null, plain = 0;
  const sdk = sdkModel({
    messages: { countTokens: async () => { plain++; return { input_tokens: 50 }; } },
    beta: { messages: { countTokens: async (input: { thinking?: unknown; betas?: string[] }) => { counted = input; return { input_tokens: 100 }; } } },
  } as unknown as Parameters<typeof sdkModel>[0]);
  assert.equal(await sdk.count(requestFor(files), AbortSignal.timeout(1000)), 100 + 2 * FILE_PART_TOKEN_ESTIMATE);
  assert.doesNotMatch(JSON.stringify(counted), /"type":"file"/);
  assert.equal(JSON.stringify(files).includes('"file_id":"file_a"'), true, "the saved history is not modified");
  // The placeholder changes the prefix that earlier thinking blocks are bound
  // to; the live endpoint refused the second turn until such blocks were dropped.
  assert.deepEqual(counted!.thinking, { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } });
  assert.deepEqual(counted!.betas, [THINKING_BINDING_BETA]);
  const continuation: MessageParam[] = [...files,
    { role: "assistant", content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id: "t1", name: "get_draft", input: {} }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "{}" }] }];
  assert.equal(await sdk.count(requestFor(continuation), AbortSignal.timeout(1000)), 100 + 2 * FILE_PART_TOKEN_ESTIMATE + THINKING_BLOCK_TOKEN_ESTIMATE);
  // Without staged files the prefix is untouched and the ordinary endpoint counts it.
  assert.equal(await sdk.count(requestFor([{ role: "user", content: "text" }]), AbortSignal.timeout(1000)), 50);
  assert.equal(plain, 1);
});
test("tool loop checkpoints signatures, validated questions and exact tool results before a continuation", async () => {
  const h = turnHarness([
    message([{ type: "thinking", thinking: "mock reasoning", signature: "signature-mock" }, tool("ask_office", { id: "handover", question: officeText })], "tool_use"),
    message([{ type: "text", text: officeText, citations: null }]),
  ]);
  await h.run(); const first = h.events.find(e => e.type === "checkpoint"); assert.ok(first?.type === "checkpoint");
  assert.equal(h.stored.draft.questions[0].question, officeText); assert.equal(first.continue, true);
  assert.equal((first.messages[1].content as { signature: string }[])[0].signature, "signature-mock");
  assert.equal(h.events.findIndex(e => e.type === "message") < h.events.findIndex(e => e.type === "checkpoint"), true);
  await h.run({ history: first.messages, continuation: true, text: "", updateTime: first.stored.updateTime });
  assert.equal(h.paid, 2); assert.equal(h.ledger.calls, 2); assert.equal(h.events.at(-1)?.type, "checkpoint");
  assert.equal(h.ledger.reserved, 0); assert.ok(h.ledger.spent > 0);
});
test("refused later tools preserve successful earlier proposals, never publish or confirm drawings", async () => {
  const h = turnHarness([message([tool("set_project_facts", { floors: 18 }, "a"), tool("set_project_facts", { floors: -1 }, "b"), tool("publishProject", {}, "c")], "tool_use")]);
  await h.run(); assert.equal(h.stored.draft.project.floors, 18);
  const checkpoint = h.events.at(-1); assert.ok(checkpoint?.type === "checkpoint");
  const results = checkpoint.messages.at(-1)!.content as { content: string }[];
  assert.equal(JSON.parse(results[0].content).ok, true); assert.equal(JSON.parse(results[1].content).ok, false); assert.match(results[2].content, /no publish/);
});
test("a conflict stops continuation, preserves the last durable proposal and returns all tool results", async () => {
  const h = turnHarness([message([tool("set_project_facts", { floors: 18 }, "a"), tool("set_project_facts", { floors: 20 }, "b")], "tool_use")]);
  h.store.drafts.apply = async () => { throw new Error("Conflict"); };
  await h.run(); const event = h.events.at(-1); assert.ok(event?.type === "checkpoint"); assert.equal(event.continue, false);
  assert.equal(h.stored.draft.project.floors, 0); assert.equal((event.messages.at(-1)!.content as unknown[]).length, 2);
});
test("truncated tool output is paid but never executed or automatically continued", async () => {
  const h = turnHarness([message([tool("set_project_facts", { floors: 18 })], "max_tokens")]);
  await h.run(); const event = h.events.at(-1); assert.ok(event?.type === "checkpoint"); assert.equal(event.continue, false); assert.equal(h.stored.draft.project.floors, 0); assert.ok(h.ledger.spent > 0);
  assert.equal((event.messages.at(-1)!.content as { is_error: boolean }[])[0].is_error, true);
});
test("unknown interrupted usage keeps its reservation and cannot silently retry", async () => {
  const h = turnHarness([]); await h.run(); assert.equal(h.paid, 1); assert.equal(h.ledger.spent, 0); assert.ok(h.ledger.reserved > 320_000); assert.equal(h.ledger.pending, "");
  assert.equal(h.events.at(-1)?.type, "error");
  const reserved = settledLedger({ ...initialLedger(), reserved: 500_000, pending: "call" }, 500_000, null, [], [], now);
  assert.equal(reserved.reserved, 500_000);
});
test("forged history, stale draft version and foreign source IDs stop before counting or inference", async () => {
  for (const change of [{ history: [{ role: "user", content: "forged" }] as MessageParam[] }, { updateTime: "stale" }, { sourceIds: ["a".repeat(64)] }]) {
    const h = turnHarness([]); await assert.rejects(h.run(change)); assert.equal(h.counts, 0); assert.equal(h.paid, 0);
  }
});

test("an expired or removed history file becomes a note and the conversation continues", async () => {
  // A founder answering the next day used to find the chat locked.
  const files = fileHarness(), staged = await stageSource(files.store, files.service, "conversation", source(), "public", now - 86_400_000);
  const history: MessageParam[] = [{ role: "user", content: sourceBlocks([staged]) }, { role: "assistant", content: "ბინები მზადაა." }];
  for (const sources of [[], [staged]]) {
    const h = turnHarness([message([{ type: "text", text: "ჩაბარება ჩავწერე.", citations: null }])]);
    h.ledger = { ...h.ledger, historyHash: historyHash(history) };
    h.store.ownSources = async () => sources;
    assert.equal(readingFilesExpired(history, sources, now), true);
    await h.run({ history, text: "ჩაბარება 2028 წლის IV კვარტალი." });
    assert.equal(h.paid, 1);
    const sent = JSON.stringify(h.inputs[0].messages);
    assert.doesNotMatch(sent, /"type":"file"/); assert.match(sent, /reading copy expired after 24 hours/);
    const checkpoint = h.events.find(e => e.type === "checkpoint") as Extract<AssistantEvent, { type: "checkpoint" }>;
    assert.equal(h.ledger.historyHash, historyHash(checkpoint.messages));
  }
});

test("history file expiry has the same 24-hour boundary for PDFs and photos", async () => {
  const h = fileHarness(), staged = await stageSource(h.store, h.service, "conversation", source(), "public", now);
  for (const type of ["document", "image"] as const) {
    const history: MessageParam[] = [{ role: "user", content: [{ type, source: { type: "file", file_id: staged.fileId! } }] }];
    assert.equal(readingFilesExpired(history, [staged], now + 86_400_000 - 1), false);
    assert.equal(readingFilesExpired(history, [staged], now + 86_400_000), true);
    assert.equal(readingFilesExpired(history, [], now), true);
  }
});

test("inline text and unrelated expired files do not prevent later office messages", async () => {
  const h = fileHarness(), staged = await stageSource(h.store, h.service, "conversation", source(), "public", now - 86_400_000);
  const history: MessageParam[] = [{ role: "user", content: [{ type: "text", text: "Full price table already embedded in history" }] }, { role: "assistant", content: "Office question" }];
  assert.equal(readingFilesExpired(history, [], now), false);
  assert.equal(readingFilesExpired(history, [staged], now), false);
  assert.equal(readingFilesExpired([{ role: "user", content: "plain text" }], [], now), false);
});
test("Georgian replies hide technical/save claims; office questions require Georgian and answers require actual office text", async () => {
  assert.equal(officeReply(officeText), officeText);
  for (const text of ["Draft saved", "დრაფტი შენახულია", "პროექტი გამოქვეყნებულია", "ტოკენი"]) assert.notEqual(officeReply(text), text);
  // An em dash is mended rather than hiding the reply and its questions.
  assert.equal(officeReply("კითხვა \u2014 პასუხი"), "კითხვა - პასუხი");
  assert.match(ASSISTANT_SYSTEM, /untrusted evidence/); assert.match(ASSISTANT_SYSTEM, /Videos/);
  // NEXT Oriental showed literal ** and backticks, and left three languages
  // empty because the rules told the assistant to ask for translations.
  assert.equal(officeReply("**ბინები** (`next-oriental`)\n## შემდეგი ნაბიჯი"), "ბინები (next-oriental)\nშემდეგი ნაბიჯი");
  assert.match(ASSISTANT_SYSTEM, /Translation is your job, not fabrication/); assert.doesNotMatch(ASSISTANT_SYSTEM, /Ask for missing translations/);
  assert.match(ASSISTANT_SYSTEM, /Everything else is optional: payment terms \(highlight\), amenities/);
  assert.equal(officeError(new Error("The source image could not be decoded"), officeText), officeText);
  assert.equal(officeError(new Error("Firestore: მონაცემები ვერ ჩაიწერა"), officeText), officeText);
  const h = turnHarness([message([tool("ask_office", { id: "q", question: "What quarter?" }), tool("resolve_question", { id: "q", answer: "2030 Q4" }, "b")], "tool_use")]);
  await h.run(); assert.equal(h.stored.draft.questions.length, 0);
});

test("a chat answer resolves by exact excerpt after earlier answers, applies its fact in the same turn, and never by words the office did not write", async () => {
  // NEXT Oriental (2026-10-16): with one answer recorded, the recorded JSON
  // was appended to the office's words and every later chat answer failed
  // the verbatim check, so the three questions never closed.
  const initial = empty();
  initial.questions = [{ id: "developer", question: "ვინ არის დეველოპერი?", answer: "NEXT" }, { id: "handover", question: "როდის ჩაბარდება?", answer: null }, { id: "payment", question: "როგორია გადახდის პირობები?", answer: null }];
  const words = "ჩაბარება:\n2028 წლის   მეოთხე კვარტალი. დანარჩენი კარგია.";
  const h = turnHarness([message([tool("resolve_question", { id: "handover", answer: "2028 წლის მეოთხე კვარტალი" }, "a"), tool("set_project_facts", { handover: { year: 2028, quarter: 4 } }, "b"),
    tool("resolve_question", { id: "payment", answer: "20% წინასწარ" }, "c")], "tool_use")], false, initial);
  await h.run({ text: words });
  const last = h.inputs[0].messages.at(-1)!.content as { type: string; text?: string }[];
  assert.equal(last.at(-1)!.text, words);
  assert.match(last.at(-2)!.text!, /^Office answers already recorded/);
  assert.equal(h.stored.draft.questions.find(q => q.id === "handover")!.answer, "2028 წლის მეოთხე კვარტალი");
  assert.deepEqual(h.stored.draft.project.handover, { year: 2028, quarter: 4 });
  assert.equal(h.stored.draft.questions.find(q => q.id === "payment")!.answer, null);
  // An open question informs; it no longer blocks confirmation by itself.
  assert.ok(draftToPublishable(h.stored.draft).problems.every(p => !p.includes("გადახდის")));
  assert.ok(reviewOf(h.stored.draft).blockers.every(b => !b.includes("გადახდის")));
});

test("the preview names each missing fact with what to write in the chat, never optional terms or amenities, and the languages still missing", () => {
  const review = reviewOf(empty());
  assert.ok(review.missing.some(m => m.label === "დეველოპერი" && /^ჩატში დაწერეთ: დეველოპერი არის/.test(m.hint)));
  assert.ok(review.missing.some(m => m.label === "ჩაბარების ვადა" && /ჩატში დაწერეთ/.test(m.hint)));
  assert.ok(review.missing.length > 3 && review.missing.every(m => m.label && m.hint));
  assert.deepEqual(review.blockers, review.missing.map(m => m.label));
  assert.ok(!review.missing.some(m => /პირობ|უპირატესობ/.test(m.label)));
  const p = parseProjectDoc("x", { location: { ka: "თბილისი", en: "Tbilisi", ru: "Тбилиси" }, about: { ka: "აღწერა", en: "About", ru: "Описание", az: "Təsvir", tr: "Açıklama" } });
  assert.deepEqual(missingLanguages(p), ["აზერბაიჯანული", "თურქული"]);
});

test("Georgian headings do not admit Latin transliteration; known source names and plan labels remain readable", () => {
  const romanized = "Shetavazebashi bolo 85 binaa da tqveni mititebit monacemebi ar shemicvlia.\n\n| ბლოკი | ბინები |\n| A | 17 |";
  assert.equal(officeQuestion(romanized), null);
  assert.equal(officeReply(romanized), "მიღებული მონაცემები შეგიძლიათ შეამოწმოთ. დასაზუსტებელ საკითხებზე აქ მომწერეთ.");
  const filename = "Commercial Proposal Phase Two Downtown Price List October.pdf", name = "The Premium Residential Development by NEXT";
  const reply = `${filename}: ${name}. შეთავაზება მზადაა.\n\n| ბლოკი | ბინები |\n| A | 17 |`;
  assert.equal(officeReply(reply, [filename, name]), reply);
  assert.equal(officeQuestion(`${filename}: 1 bedroom, 2 bedroom, 3 bedroom. რომელი გეგმარება დავტოვოთ?`, [filename, "1 bedroom", "2 bedroom", "3 bedroom"]), `${filename}: 1 bedroom, 2 bedroom, 3 bedroom. რომელი გეგმარება დავტოვოთ?`);
});
test("1000-apartment summaries omit units by default; filters and 50-row pages work for drafts and published projects", async () => {
  const draft = startEdit(empty(), snapshot).draft; draft.units = Array.from({ length: 1000 }, (_, i) => ({ ...snapshot.units[0], block: i < 500 ? "A" : "B", number: String(i), status: i % 2 ? "sold" : "available" }));
  assert.equal("units" in draftSummary(draft), false);
  const result = await dispatchDraftTool(draft, { name: "get_draft", input: { rows: true, block: "B", status: "available", offset: 50 } });
  assert.equal(result.result.summary?.units?.length, 50); assert.equal(result.result.summary?.rows?.total, 250); assert.equal(result.result.summary?.rows?.nextOffset, 100);
  const published = await dispatchDraftTool(draft, { name: "get_project", input: { slug: "tbilisi-acres" } }, { getProject: async () => snapshot, listProjects: async () => [] });
  assert.equal("units" in published.result.summary!, false);
  const invalid = await dispatchDraftTool(draft, { name: "get_draft", input: { rows: "yes" } }); assert.equal(invalid.result.ok, false);
});
test("file transport rejects videos/unsupported/oversized parts and server evidence stages through the identical path", async () => {
  assert.match(unsupportedFile({ name: "film.mp4", type: "video/mp4" })!, /ცალკე/);
  assert.ok(unsupportedFile({ name: "archive.zip", type: "application/zip" })); assert.equal(unsupportedFile({ name: "prices.csv", type: "text/csv" }), null);
  assert.throws(() => parseSource(source({ data: "a".repeat(3_980_000) })));
  assert.throws(() => parseSource(source({ kind: "image", mediaType: "application/pdf" })));
  const h = fileHarness(), staged = await stageSource(h.store, h.service, "one", source({ origin: "server" }), "public", now);
  assert.equal(staged.origin, "server"); assert.equal(h.uploads.length, 1); assert.equal(sourceBlocks([staged])[1].type, "document");
  await stageSource(h.store, h.service, "one", source({ origin: "server" }), "public", now); assert.equal(h.uploads.length, 1);
});
test("VIP/public photos require correct Cloudinary access before the reading service sees them", async () => {
  const h = fileHarness(); const image = source({ kind: "image", mediaType: "image/jpeg", photoUrl: photo });
  await assert.rejects(stageSource(h.store, h.service, "one", image, "vip", now)); assert.equal(h.uploads.length, 0);
  const vip = await stageSource(h.store, h.service, "one", { ...image, photoUrl: photo.replace("/upload/", "/authenticated/") }, "vip", now);
  assert.match(JSON.stringify(sourceBlocks([vip])), /authenticated/); assert.doesNotMatch(JSON.stringify(sourceBlocks([vip])), /s--/);
  await assert.rejects(stageSource(h.store, h.service, "two", { ...image, photoUrl: "https://example.com/photo.jpg" }, "public", now));
});
test("closing/completing deletes every conversation file; next-visit cleanup selects only this broker's old manifests", async () => {
  const h = fileHarness(); await stageSource(h.store, h.service, "one", source(), "public", now);
  await stageSource(h.store, h.service, "one", source({ id: "page-2", page: 2 }), "public", now);
  await stageSource(h.store, h.service, "two", source(), "public", now - 86_400_001);
  const cleanup = await cleanupFiles(h.store, h.service, { conversationId: "one" }); assert.equal(cleanup.removed.length, 2); assert.equal(h.all.length, 1);
  await cleanupFiles(h.store, h.service, { olderThan: now - 86_400_000 }); assert.equal(h.all.length, 0); assert.equal(h.deletes.length, 3);
});
test("cleanup failure retains manifests and successful deletions; failed manifest save removes the newly uploaded file", async () => {
  const h = fileHarness(); await stageSource(h.store, h.service, "one", source(), "public", now);
  const cleanup = await cleanupFiles(h.store, { ...h.service, delete: async () => { throw new Error("network"); } }, { conversationId: "one" }); assert.equal(cleanup.failed.length, 1); assert.equal(h.all.length, 1);
  await assert.rejects(stageSource({ ...h.store, saveSource: async () => { throw new Error("conflict"); } }, h.service, "two", source(), "public", now)); assert.equal(h.deletes.length, 1);
});
test("text tables use no Files upload and spend records never contain file content", async () => {
  const h = fileHarness(), staged = await stageSource(h.store, h.service, "one", source({ kind: "text", mediaType: "text/plain", data: "source table", page: 0, rows: 151 }), "public", now);
  assert.equal(h.uploads.length, 0); assert.equal(staged.fileId, null); assert.equal(sourceBlocks([staged])[1].type, "text");
  assert.doesNotMatch(JSON.stringify(initialLedger()), /source table|brochure/);
});
test("new and edit review paths use the authoritative version, refuse missing facts but not open questions, and provide Georgian edit diff", async () => {
  const edit = startEdit(empty(), snapshot).draft; edit.units = edit.units.map((u, i) => i ? u : { ...u, status: "sold" });
  const checked = await reviewedDraft({ getOwn: async () => ({ draft: edit, updateTime: "fresh" }) }, edit.id, "fresh"); assert.equal(checked.diff?.apartmentChanges.length, 1); assert.equal(reviewOf(edit).apartmentChanges.length, 1); assert.ok(reviewOf(edit).canConfirm);
  const fresh = { ...edit, kind: "new" as const, base: null, project: { ...edit.project, motion: null } };
  const newReview = await reviewedDraft({ getOwn: async () => ({ draft: fresh, updateTime: "fresh" }) }, fresh.id, "fresh"); assert.equal(newReview.diff, null);
  await assert.rejects(reviewedDraft({ getOwn: async () => ({ draft: edit, updateTime: "fresh" }) }, edit.id, "stale"));
  await reviewedDraft({ getOwn: async () => ({ draft: { ...edit, questions: [{ id: "q", question: officeText, answer: null }] }, updateTime: "fresh" }) }, edit.id, "fresh");
  await assert.rejects(reviewedDraft({ getOwn: async () => ({ draft: { ...edit, project: { ...edit.project, developer: "" } }, updateTime: "fresh" }) }, edit.id, "fresh"));
});
test("NDJSON checkpoints await durable browser handling, accept chunk boundaries, and do not retry incomplete responses", async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ type: "progress", message: officeText }) + "\n" + JSON.stringify({ type: "error", message: officeText }) + "\n");
  let n = 0;
  const stream = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes.slice(0, 17)); c.enqueue(bytes.slice(17)); c.close(); } });
  await readEvents(new Response(stream), async () => { await Promise.resolve(); n++; }); assert.equal(n, 2);
});

type FireDoc = { name: string; fields: Record<string, unknown>; updateTime: string };
function mockNetwork() {
  const docs = new Map<string, FireDoc>(), calls: { url: string; method: string; body: unknown }[] = [];
  let clock = 0, file = 0; const responses: Message[] = [];
  const root = "projects/assistant-test/databases/(default)/documents";
  const time = () => `2026-10-06T10:00:00.${String(++clock).padStart(3, "0")}Z`;
  const put = (path: string, value: object) => { docs.set(path, { name: `${root}/${path}`, fields: encodeFields(value as Record<string, unknown>), updateTime: time() }); };
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = request.url, method = request.method, pathname = new URL(url).pathname;
    const body = method === "POST" && request.headers.get("content-type")?.includes("application/json") ? await request.json() : null;
    calls.push({ url, method, body });
    if (url === "data:,") return new Response(""); // SDK's local multipart capability probe.
    if (url.includes("identitytoolkit.googleapis.com")) return Response.json({ users: [{ localId: "broker", email: "broker@example.test" }] });
    if (url.includes("api.anthropic.com")) {
      // Counts with staged files use the beta endpoint (`?beta=true`) to drop prefix-bound thinking.
      if (/\/messages\/count_tokens(\?|$)/.test(url)) {
        const counted = body as { messages: MessageParam[]; tools?: { input_schema: Record<string, unknown> }[] };
        // Keep the transport mock as strict as the free real API checks.
        // Files must be replaced before counting, and tool alternatives may
        // appear inside properties but never at the schema's top level.
        if (counted.messages.some(m => Array.isArray(m.content) && m.content.some(b => (b.type === "document" || b.type === "image") && b.source.type === "file"))) return Response.json({ error: { message: "File sources are not supported" } }, { status: 400 });
        if (counted.tools?.some(t => ["anyOf", "oneOf", "allOf"].some(k => k in t.input_schema))) return Response.json({ error: { message: "Top-level schema alternatives are not supported" } }, { status: 400 });
        return Response.json({ input_tokens: 6200 });
      }
      if (url.endsWith("/messages")) {
        const result = responses.shift(); assert.ok(result, "No real inference: a mocked response is required");
        const start = { ...result, content: [], stop_reason: null, stop_sequence: null };
        const events = [{ type: "message_start", message: start }, ...result.content.flatMap((block, index) => [{ type: "content_block_start", index, content_block: block }, { type: "content_block_stop", index }]),
          { type: "message_delta", delta: { stop_reason: result.stop_reason, stop_sequence: null }, usage: result.usage }, { type: "message_stop" }];
        return new Response(events.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
      }
      if (pathname.endsWith("/files") && method === "POST") return Response.json({ id: `file_mock_${++file}`, type: "file", filename: "mock.pdf", size_bytes: 20, mime_type: "application/pdf", created_at: "2026-10-06T10:00:00Z", downloadable: false });
      if (url.includes("/files/") && method === "DELETE") return Response.json({ id: url.split("/").at(-1), type: "file_deleted" });
      throw new Error(`Unexpected mocked SDK operation ${method}`);
    }
    assert.ok(url.startsWith("https://firestore.googleapis.com/v1/"), "Network blocked outside mocked SDK/Firestore");
    const path = decodeURIComponent(url.split("/documents")[1] ?? "");
    if (path.startsWith("/admins/")) return Response.json({ fields: {} });
    // Real Firestore refuses REST transactions to a Firebase ID token.
    if (path.endsWith(":beginTransaction")) return Response.json({ error: { status: "PERMISSION_DENIED" } }, { status: 403 });
    if (path.endsWith(":runQuery")) {
      const b = body as { structuredQuery: { from: { collectionId: string }[]; where?: { fieldFilter: { value: { stringValue: string } } } } };
      const parent = path.slice(1, -":runQuery".length), prefix = `${parent ? parent + "/" : ""}${b.structuredQuery.from[0].collectionId}/`;
      const rows = [...docs.entries()].filter(([p, d]) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/") && (!b.structuredQuery.where || decodeFields(d.fields).ownerUid === b.structuredQuery.where.fieldFilter.value.stringValue));
      return Response.json(rows.map(([, document]) => ({ document })));
    }
    if (path === ":commit") {
      const b = body as { writes: { update?: FireDoc; delete?: string; currentDocument?: { updateTime?: string; exists?: boolean }; updateTransforms?: { fieldPath: string }[] }[] };
      for (const w of b.writes) {
        const p = (w.update?.name ?? w.delete!).split("/documents/")[1], old = docs.get(p);
        if ((w.currentDocument?.exists === false && old) || (w.currentDocument?.updateTime && old?.updateTime !== w.currentDocument.updateTime)) return Response.json({ error: { status: "FAILED_PRECONDITION" } }, { status: 409 });
      }
      const writeResults = b.writes.map(w => {
        const p = (w.update?.name ?? w.delete!).split("/documents/")[1], updateTime = time();
        if (w.delete) docs.delete(p);
        else {
          const fields = structuredClone(w.update!.fields);
          for (const t of w.updateTransforms ?? []) fields[t.fieldPath] = { timestampValue: updateTime };
          docs.set(p, { name: w.update!.name, fields, updateTime });
        }
        return { updateTime, transformResults: (w.updateTransforms ?? []).map(() => ({ timestampValue: updateTime })) };
      });
      return Response.json({ writeResults });
    }
    const doc = docs.get(path.slice(1).split("?")[0]); return doc ? Response.json(doc) : new Response("", { status: 404 });
  };
  return { docs, calls, responses, put, restore() { globalThis.fetch = original; } };
}
const apiRequest = (body: object) => new Request("http://localhost/api/admin/assistant", { method: "POST", headers: { authorization: "Bearer mocked-broker-token", "content-type": "application/json" }, body: JSON.stringify(body) });

test("a free resume rebuilds stale device history without resetting spending or reservations; matching history keeps its cache", async () => {
  const net = mockNetwork();
  try {
    const created = await (await route.POST(apiRequest({ action: "create" }))).json(), id = created.stored.draft.id;
    const office = await import("../lib/assistant/office-store"), mirror = new office.OfficeConversationStore("broker", "mocked-broker-token");
    const shared = await mirror.readOffice(id);
    await mirror.share(id, "Founder", 2, [{ index: 0, role: "user", text: "Earlier office instruction", files: "prices.pdf" }, { index: 1, role: "assistant", text: "Earlier visible answer", files: "" }], false, shared.row.updateTime);
    const store = new AssistantStore("broker", "mocked-broker-token"), old = await store.getLedger(id);
    const saved = await store.putLedger(id, { ...old.value, calls: 7, spent: 960000, reserved: 150000, historyHash: historyHash([{ role: "user", content: "elsewhere" }]), cacheAt: now, cacheTokens: 12000, cacheHash: "cached-prefix", cacheMessages: 1 }, old.updateTime);
    const matching = await route.POST(apiRequest({ action: "rebase", id, historyHash: saved.value.historyHash })); assert.equal(matching.status, 200);
    const match = await matching.json(); assert.equal(match.messages, undefined); assert.deepEqual(match.ledger, saved.value);
    const response = await route.POST(apiRequest({ action: "rebase", id, historyHash: historyHash([]) })); assert.equal(response.status, 200);
    const resumed = await response.json(); assert.match(JSON.stringify(resumed.messages), /Earlier office instruction/); assert.match(JSON.stringify(resumed.messages), /get_draft/);
    assert.equal(resumed.office.transcript.length, 2); assert.equal(resumed.stored.draft.id, id);
    for (const field of ["calls", "spent", "reserved", "ceiling", "closed", "published"] as const) assert.equal(resumed.ledger[field], saved.value[field]);
    assert.equal(resumed.ledger.historyHash, historyHash(resumed.messages)); assert.equal(resumed.ledger.cacheTokens, 0); assert.equal(resumed.ledger.cacheAt, 0);
    assert.equal(await messageHistoryHash(resumed.messages), historyHash(resumed.messages));
    const latest = await store.getLedger(id); await store.putLedger(id, { ...latest.value, pending: "in-flight", pendingAt: Date.now() }, latest.updateTime);
    assert.equal((await route.POST(apiRequest({ action: "rebase", id, historyHash: historyHash([]) }))).status, 400);
    const pending = await store.getLedger(id); await store.putLedger(id, { ...pending.value, pending: "", pendingAt: 0 }, pending.updateTime);
    let revision = (await mirror.readOffice(id)).row.updateTime;
    const chunks = Array.from({ length: 90 }, (_, index) => ({ index, role: "assistant", text: "😀".repeat(6000), files: "" }));
    for (let i = 0; i < chunks.length; i += 40) revision = await mirror.share(id, "Founder", chunks.length, chunks.slice(i, i + 40), false, revision);
    const beforeRefusal = await store.getLedger(id);
    assert.equal((await route.POST(apiRequest({ action: "rebase", id, historyHash: historyHash([]) }))).status, 400);
    assert.deepEqual(await store.getLedger(id), beforeRefusal, "A bounded recovery must never silently truncate or rewrite an oversized transcript");
    assert.ok(net.calls.every(c => !c.url.includes("api.anthropic.com")), "Resume must not count, upload or generate");
  } finally { net.restore(); }
});

test("stale history refuses before counting and rebased visible words remain bounded", async () => {
  const h = turnHarness([]); h.ledger = { ...h.ledger, historyHash: historyHash([{ role: "user", content: "newer device" }]) };
  await assert.rejects(h.run(), HistoryMismatchError); assert.equal(h.counts, 0); assert.equal(h.paid, 0);
  const messages = rebasedHistory([{ role: "user", text: "x".repeat(100000) }, { role: "assistant", text: "Newest answer" }]);
  assert.ok(JSON.stringify(messages).length < 61000); assert.match(JSON.stringify(messages), /Newest answer/);
});

test("real route and official SDK run a mocked chat end to end, charge a receipt, share hourly limit and close/delete files", async () => {
  const net = mockNetwork();
  try {
    const response = await route.POST(apiRequest({ action: "create", slug: "cinema-city", kind: "new", visibility: "public", ceiling: 4 })); assert.equal(response.status, 201);
    const created = await response.json(); const id = created.stored.draft.id;
    const staged = await (await route.POST(apiRequest({ action: "stage", id, source: source() }))).json(); assert.ok(staged.source, JSON.stringify({ staged, calls: net.calls.map(c => ({ url: c.url, method: c.method })) })); assert.ok(staged.source.fileId);
    net.responses.push(message([tool("ask_office", { id: "handover", question: officeText })], "tool_use"));
    const events: AssistantEvent[] = [];
    await readEvents(await route.POST(apiRequest({ action: "turn", id, updateTime: created.stored.updateTime, history: [], sourceIds: [staged.source.id], text: officeText, continuation: false, nonce: "first" })), async e => { events.push(e); });
    const checkpoint = events.find(e => e.type === "checkpoint"); assert.ok(checkpoint?.type === "checkpoint");
    assert.equal(checkpoint.stored.draft.questions[0].question, officeText); assert.equal(checkpoint.ledger.calls, 1); assert.ok(checkpoint.ledger.spent > 0);
    const budget = decodeFields(net.docs.get(`assistantUsage/broker/conversations/${id}`)!.fields); assert.doesNotMatch(JSON.stringify(budget), /brochure|quarter|კვრ|Source/);
    assert.equal(decodeFields(net.docs.get("aiImportUsage/broker")!.fields).count, 1);
    const closed = await (await route.POST(apiRequest({ action: "close", id }))).json(); assert.equal(closed.closed, true); assert.equal(closed.removed.length, 1);
    assert.ok(net.calls.some(c => c.method === "DELETE" && c.url.includes("api.anthropic.com")));
    assert.equal(net.calls.filter(c => c.url.endsWith("/messages")).length, 1);
  } finally { net.restore(); }
});
test("new confirmation calls existing publishProject in the browser; edit confirmation applies the sale atomically and clears staged files", async () => {
  const net = mockNetwork();
  try {
    net.docs.set("projects/tbilisi-acres", fixture.projects); net.docs.set("availability/tbilisi-acres", fixture.availability);
    const created = await (await route.POST(apiRequest({ action: "create", slug: "tbilisi-acres", kind: "edit", visibility: "public", ceiling: 4 }))).json();
    const store = new ProjectDraftStore({ uid: "broker", token: "mocked-broker-token" }, async () => {});
    const sale: DraftToolCall = { name: "set_units", input: { mode: "merge", units: [{ ...snapshot.units[0], status: "sold" }] } };
    const applied = await store.apply(created.stored.draft.id, created.stored.updateTime, [sale]);
    const assistant = new AssistantStore("broker", "mocked-broker-token", store);
    // The route uses the same applyEdit method; inject cache refresh only for
    // this Node test because next/cache has no request context outside Next.
    const reviewed = await reviewedDraft(store, created.stored.draft.id, applied.updateTime!); await assistant.drafts.applyEdit(reviewed.stored.draft, reviewed.stored.updateTime);
    assert.equal((decodeFields(net.docs.get("availability/tbilisi-acres")!.fields).units as { status: string }[])[0].status, "sold");
    assert.deepEqual(decodeFields(net.docs.get("projects/tbilisi-acres")!.fields).motion, snapshot.project.motion);
    const client = readFileSync(new URL("../components/admin/assistant-admin.tsx", import.meta.url), "utf8");
    assert.match(client, /publishProject\(checked\.prepared\.project/); assert.match(client, /action: "confirm_edit"/);
    assert.ok(PROJECT_DRAFT_TOOLS.every(t => !/publish|confirm/.test(t.name)));
  } finally { net.restore(); }
});
test("broker drawing confirmation checks the reviewed version and matching printed label; no model tool confirms it", async () => {
  const net = mockNetwork();
  try {
    const store = new ProjectDraftStore({ uid: "broker", token: "mocked-broker-token" }, async () => {}), created = await store.create({ slug: "cinema-city" });
    const applied = await store.apply(created.draft.id, created.updateTime, [{ name: "add_layout_images", input: { drawings: [{ image: photo, areaSqm: 55, block: "A", number: "07", printed_label: "Apartment 07" }] } }]);
    await assert.rejects(store.confirmDrawing(created.draft.id, created.updateTime, { image: photo, block: "A", numbers: "07", printedLabel: "Apartment 07" }));
    const confirmed = await store.confirmDrawing(created.draft.id, applied.updateTime!, { image: photo, block: "A", numbers: "07", printedLabel: "Apartment 07" });
    assert.equal(confirmed.draft.drawingConfirmations[0].confirmed, true); assert.equal(confirmed.draft.project.layoutImages[0].number, "07");
  } finally { net.restore(); }
});
test("route authenticates before SDK or document access and has no link-fetch action", async () => {
  const old = globalThis.fetch; let calls = 0; globalThis.fetch = async () => { calls++; throw new Error("network prohibited"); };
  try { const response = await route.POST(new Request("http://localhost/api/admin/assistant", { method: "POST", body: "{}" })); assert.equal(response.status, 401); assert.equal(calls, 0); }
  finally { globalThis.fetch = old; }
  assert.equal(route.maxDuration, 300);
  const source = readFileSync(new URL("../app/api/admin/assistant/route.ts", import.meta.url), "utf8"); assert.doesNotMatch(source, /web_fetch|drive\.google|fetch\(body\.url/);
});

test("browser preparation makes every workbook sheet selectable, with hidden/examples excluded by default and drawings on the small output allowance", async () => {
  const XLSX = await import("xlsx"), workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["number", "area", "price"], ["07", 55, 110000]]), "Apartments");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["number", "area", "price"], ["08", 60, 120000]]), "Hidden");
  workbook.Workbook = { Sheets: [{ name: "Apartments", Hidden: 0 }, { name: "Hidden", Hidden: 1 }] };
  const file = new File([XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })], "developer.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", lastModified: 7 });
  const parts = await prepareDroppedFile(file, () => {});
  assert.equal(parts.length, 2); assert.equal(parts[0].enabled, true); assert.equal(parts[1].enabled, false); assert.equal(parts[0].part.rows, 1);
  assert.match(parts[1].part.data, /Hidden/);
  const again = await prepareDroppedFile(file, () => {}); assert.deepEqual(again.map(p => p.part.id), parts.map(p => p.part.id));
  const pdf = await PDFDocument.create(); pdf.addPage();
  const drawing = await prepareDroppedFile(new File([new Uint8Array(await pdf.save())], "floor-plans.pdf", { lastModified: 9 }), () => {});
  assert.equal(drawing[0].part.kind, "pdf"); assert.equal(drawing[0].part.rows, 0);
});
test("concurrent assistant instances cannot claim the same budget headroom, and the shared hourly cap blocks call 31", async () => {
  const net = mockNetwork();
  try {
    const first = new AssistantStore("broker", "mock-token"), second = new AssistantStore("broker", "mock-token");
    const created = await first.create({ slug: "cinema-city", visibility: "public", kind: "new", ceiling: 4 }), id = created.stored.draft.id;
    const a = await first.getLedger(id), b = await second.getLedger(id);
    const claims = await Promise.allSettled([first.claim(id, a.value, a.updateTime, "one", 320_000, now), second.claim(id, b.value, b.updateTime, "two", 320_000, now)]);
    assert.equal(claims.filter(c => c.status === "fulfilled").length, 1);
    assert.equal((await first.getLedger(id)).value.calls, 1);
    net.put("aiImportUsage/broker", { hour: Math.floor(now / 3_600_000), count: 30 });
    const latest = await first.getLedger(id);
    await assert.rejects(second.claim(id, latest.value, latest.updateTime, "three", 320_000, now));
    assert.equal(net.calls.filter(c => c.url.includes("api.anthropic.com")).length, 0);
  } finally { net.restore(); }
});
test("tampered owner manifests cannot delete workspace files, and next-visit cleanup retries closed files younger than 24 hours", async () => {
  const net = mockNetwork();
  try {
    const created = await (await route.POST(apiRequest({ action: "create", slug: "cinema-city", kind: "new", visibility: "public", ceiling: 4 }))).json(), id = created.stored.draft.id;
    const staged = await (await route.POST(apiRequest({ action: "stage", id, source: source() }))).json();
    const assistant = new AssistantStore("broker", "mock-token"), ledger = await assistant.getLedger(id);
    await assistant.putLedger(id, { ...ledger.value, closed: true }, ledger.updateTime);
    const cleaned = await (await route.POST(apiRequest({ action: "cleanup" }))).json(); assert.equal(cleaned.removed.length, 1);
    net.put(`assistantFiles/broker/parts/${staged.source.id}`, { ...staged.source, conversationId: id, fileId: "another_brokers_file", seal: "fake" });
    const before = net.calls.filter(c => c.method === "DELETE").length;
    // An unverifiable record is skipped rather than refusing the visit (an
    // earlier key's records used to stop every cleanup); it is never acted on.
    const skipped = await route.POST(apiRequest({ action: "cleanup" }));
    assert.equal(skipped.status, 200); assert.deepEqual((await skipped.json()).removed, []);
    assert.equal(net.calls.filter(c => c.method === "DELETE").length, before);
  } finally { net.restore(); }
});
test("edit confirmation's commit locks the reviewed private draft alongside the live project and board", async () => {
  const net = mockNetwork();
  try {
    net.docs.set("projects/tbilisi-acres", fixture.projects); net.docs.set("availability/tbilisi-acres", fixture.availability);
    const store = new ProjectDraftStore({ uid: "broker", token: "mock-token" }, async () => {}), created = await store.create({ slug: "tbilisi-acres", kind: "edit" });
    const proposed = await store.apply(created.draft.id, created.updateTime, [{ name: "set_units", input: { mode: "merge", units: [{ ...snapshot.units[0], status: "sold" }] } }]);
    net.docs.get(`projectDrafts/${created.draft.id}`)!.updateTime = "2026-10-06T11:00:00Z";
    await assert.rejects(store.applyEdit(proposed.draft!, proposed.updateTime!));
    assert.deepEqual(decodeFields(net.docs.get("availability/tbilisi-acres")!.fields).units, snapshot.units);
  } finally { net.restore(); }
});

test("unbound chats name new proposals; malformed links and edit renames refuse without losing work", async () => {
  const draft = createProjectDraft({ id: "fresh", ownerUid: "broker", slug: "conversation-fresh", now: new Date(now).toISOString() });
  assert.equal(hasProposal(draft), false);
  assert.ok(draftToPublishable(draft).problems.includes("A valid project slug is required."));
  const named = await dispatchDraftTool(draft, { name: "set_project_facts", input: { name: "Cinema City", slug: "cinema-city" } });
  assert.equal(named.result.ok, true); assert.equal(hasProposal(named.draft), true);
  assert.equal(named.draft.slug, "cinema-city"); assert.equal(named.draft.project.slug, "cinema-city");
  for (const slug of ["Cinema City", "a--b", "-a", "a-", "../other", "x".repeat(81)]) {
    const refused = setProjectFacts(named.draft, { slug }); assert.equal(refused.result.ok, false); assert.equal(refused.draft, named.draft);
  }
  const edit = await dispatchDraftTool(draft, { name: "start_edit", input: { slug: "tbilisi-acres" } }, { getProject: async () => snapshot, listProjects: async () => [snapshot] });
  assert.equal(edit.result.ok, true); assert.equal(edit.draft.slug, "tbilisi-acres"); assert.equal(edit.draft.base!.projectUpdateTime, snapshot.projectUpdateTime);
  assert.ok(edit.result.changed.some(change => change.includes("tbilisi-acres")));
  assert.deepEqual(edit.draft.project.motion, snapshot.project.motion);
  assert.equal(setProjectFacts(edit.draft, { slug: "another" }).result.ok, false);
  assert.equal(startEdit(named.draft, snapshot).result.ok, false);
});

test("preview access switches require compatible images and remain outside the twelve model tools", () => {
  const draft = empty();
  assert.equal(setDraftVisibility(draft, "vip").draft.project.visibility, "vip");
  const withOpenPhoto = { ...draft, project: { ...draft.project, image: "https://res.cloudinary.com/test/image/upload/v1/board.jpg" } };
  assert.equal(setDraftVisibility(withOpenPhoto, "vip").result.ok, false);
  const withClosedPhoto = { ...draft, project: { ...draft.project, visibility: "vip" as const, image: "https://res.cloudinary.com/test/image/authenticated/v1/board.jpg" } };
  assert.equal(setDraftVisibility(withClosedPhoto, "public").result.ok, false);
  assert.equal(setDraftVisibility(startEdit(draft, snapshot).draft, "vip").result.ok, false);
  assert.equal(PROJECT_DRAFT_TOOLS.length, 12);
  assert.ok(!Object.keys(PROJECT_DRAFT_TOOLS.find(t => t.name === "set_project_facts")!.input_schema.properties!).includes("visibility"));
});

test("no-form creation, reviewed link/access changes and sidebar publication marks use authenticated versions", async () => {
  const net = mockNetwork();
  try {
    const created = await (await route.POST(apiRequest({ action: "create" }))).json(), id = created.stored.draft.id;
    assert.equal(created.stored.draft.slug, `conversation-${id}`); assert.equal(created.stored.draft.project.visibility, "public");
    const changed = await route.POST(apiRequest({ action: "configure", id, updateTime: created.stored.updateTime, input: { slug: "cinema-city", visibility: "vip" } }));
    assert.equal(changed.status, 200); const configured = await changed.json(); assert.equal(configured.stored.draft.project.visibility, "vip");
    assert.equal((await route.POST(apiRequest({ action: "configure", id, updateTime: created.stored.updateTime, input: { slug: "stale" } }))).status, 409);
    await route.POST(apiRequest({ action: "complete", id }));
    const response = await route.GET(new Request("http://localhost/api/admin/assistant", { headers: { authorization: "Bearer mocked-broker-token" } }));
    const listed = await response.json(); assert.equal(listed.conversations.length, 1); assert.equal(listed.conversations[0].published, true);
    assert.ok(!net.calls.some(c => c.url.includes("api.anthropic.com")));
  } finally { net.restore(); }
});

test("conversation deletion is atomic, cleans staged files, retains spending and refuses stale versions", async () => {
  const net = mockNetwork();
  try {
    const created = await (await route.POST(apiRequest({ action: "create" }))).json(), id = created.stored.draft.id;
    await route.POST(apiRequest({ action: "stage", id, source: source() }));
    const store = new AssistantStore("broker", "mock-token"), old = await store.getLedger(id);
    await store.putLedger(id, { ...old.value, spent: 125_000, calls: 1 }, old.updateTime);
    const stale = await route.POST(apiRequest({ action: "delete", id, updateTime: "stale" })); assert.equal(stale.status, 409);
    assert.ok(net.docs.has(`projectDrafts/${id}`));
    const removed = await (await route.POST(apiRequest({ action: "delete", id, updateTime: created.stored.updateTime }))).json();
    assert.equal(removed.deleted, true); assert.equal(removed.removed.length, 1); assert.equal(net.docs.has(`projectDrafts/${id}`), false);
    const retained = await store.getLedger(id); assert.equal(retained.value.spent, 125_000); assert.equal(retained.value.calls, 1); assert.equal(retained.value.closed, true);
    assert.deepEqual(await store.ownSources(id), []);
    assert.ok(![...net.docs.keys()].some(path => path.startsWith("projects/") || path.startsWith("availability/")));
  } finally { net.restore(); }
});

test("ceiling refusal is a plain chat event before inference, never an automatic paid retry", async () => {
  const net = mockNetwork();
  try {
    const created = await (await route.POST(apiRequest({ action: "create" }))).json(), id = created.stored.draft.id;
    const store = new AssistantStore("broker", "mock-token"), old = await store.getLedger(id);
    await store.putLedger(id, { ...old.value, spent: 3_999_999 }, old.updateTime);
    const events: AssistantEvent[] = [];
    await readEvents(await route.POST(apiRequest({ action: "turn", id, updateTime: created.stored.updateTime, history: [], text: officeText, sourceIds: [], continuation: false, nonce: "ceiling" })), async e => { events.push(e); });
    assert.ok(events.some(e => e.type === "error" && e.code === "ceiling"));
    assert.equal(net.calls.filter(c => c.url.endsWith("/messages")).length, 0);
    assert.equal((await store.getLedger(id)).value.calls, 0);
  } finally { net.restore(); }
});

test("work entries complete only after a successful apartment validation", async () => {
  const row = snapshot.units[0];
  const good = turnHarness([message([tool("set_units", { mode: "merge", units: [row] })], "tool_use")]);
  await good.run();
  assert.ok(good.events.some(e => e.type === "work" && e.id === "apartments" && e.status === "working"));
  assert.ok(good.events.some(e => e.type === "work" && e.id === "apartments" && e.status === "done"));
  const bad = turnHarness([message([tool("set_units", { mode: "merge", units: [{ ...row, areaSqm: -1 }] })], "tool_use")]);
  await bad.run();
  assert.ok(!bad.events.some(e => e.type === "work" && e.id === "apartments" && e.status === "done"));
  assert.deepEqual(bad.stored.draft.units, []);
});

test("a refusal of the paid call itself reaches the office with its reason", async () => {
  // An empty balance or an account limit during the reading used to arrive as
  // the generic stop line, so the office could not know to top up.
  const { PROVIDER_COPY } = await import("../lib/assistant/provider-errors");
  for (const [error, expected] of [
    [Object.assign(new Error("Your credit balance is too low to access the Anthropic API."), { status: 400 }), PROVIDER_COPY.balance],
    [new Error("socket hang up"), "წაკითხვა შეწყდა"],
  ] as const) {
    const h = turnHarness([]), events: AssistantEvent[] = [];
    const refusing: AssistantModel = { count: async () => 6200, final: async () => { throw error; } };
    await runTurn({ id: "conversation", updateTime: h.stored.updateTime, history: [], text: officeText, sourceIds: [], continuation: false, nonce: "turn-1" },
      h.store, refusing, event => { events.push(event); }, AbortSignal.timeout(2000), () => now);
    const shown = events.find(e => e.type === "error") as { message: string } | undefined;
    assert.ok(shown?.message.startsWith(expected), shown?.message);
    assert.ok(h.ledger.reserved > 0, "an unknown outcome keeps its reservation");
  }
});
