import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Message, MessageParam, ImageBlockParam } from "@anthropic-ai/sdk/resources/messages";
import { runTurn } from "../../lib/assistant/turn";
import type { AssistantEvent } from "../../lib/assistant/types";
import type { PictureCut } from "../../lib/assistant-cuts";
import type { CutAssets } from "../../lib/assistant/cut-assets";
import { pictureCheckOutputTokens } from "../../lib/assistant/picture-check-request";

/** The rules contract captures these production store writes, rather than
 * maintaining handwritten permission payloads that can drift from the app. */
export async function pictureFixture(count = 4, vip = false) {
  process.env.ANTHROPIC_API_KEY = "mock-picture-key";
  for (const k of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${k}`] = "cut-test";
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "cut-test"; process.env.CLOUDINARY_API_KEY = "mock-key"; process.env.CLOUDINARY_API_SECRET = "mock-secret";
  const { runPictureCheck } = await import("../../lib/assistant/picture-check");
  const { AssistantCutStore } = await import("../../lib/assistant/cut-store"), { cutAssets } = await import("../../lib/assistant/cut-assets"), { mockAssistantRest } = await import("./assistant-rest");
  const net = mockAssistantRest(), store = new AssistantCutStore("broker", "mock-token");
  const created = await store.create({ slug: "cinema-fixture", visibility: vip ? "vip" : "public" }), id = created.stored.draft.id;
  const source = { id: "a".repeat(64), partId: "page-1", name: "Cinema City Price List.pdf", origin: "drop" as const, kind: "pdf" as const, mediaType: "application/pdf" as const, page: 1, rows: 15, fileId: "file_source", hash: "b".repeat(64), createdAt: Date.now(), pdfPage: true };
  await store.saveSource({ ...source, conversationId: id });
  const image: ImageBlockParam = { type: "image", source: { type: "base64", media_type: "image/jpeg", data: Buffer.from("registered-image-bytes").toString("base64") } };
  const assets: CutAssets = { ...cutAssets(), reviewImage: async () => image, delete: async () => {}, find: async () => null };
  const usage = { input_tokens: 100, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  const result = (content: Message["content"], stop_reason = "tool_use") => ({ id: "mock", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason, stop_sequence: null, content, usage }) as Message;
  const events: AssistantEvent[] = [];
  const box = { x: .371, y: .371, width: .188, height: .165 };
  await runTurn({ id, updateTime: created.stored.updateTime, history: [], text: "ნახაზები დაამატეთ", sourceIds: [source.id], continuation: false, nonce: "initial" }, store,
    { count: async () => 6000, final: async () => result(Array.from({ length: count }, (_, i) => ({ type: "tool_use", id: `draw-${i}`, name: "cut_page_picture", input: { source_id: source.id, box, purpose: "drawing", block: "", number: String(401 + i), printed_label: String(401 + i), areaSqm: 56.1 }, caller: { type: "direct" } }))) }, e => { events.push(e); }, AbortSignal.timeout(5000));
  const c = events.find(e => e.type === "checkpoint"); assert.ok(c?.type === "checkpoint");
  let history: MessageParam[] = c.messages;
  const finish = async (cut: PictureCut, skip = false) => {
    const stored = await store.drafts.getOwn(id);
    if (!skip) await store.ticketCut(id, cut.id, stored.updateTime, assets);
    const upload = { public_id: cut.publicId, version: 1, signature: createHash("sha1").update(`public_id=${cut.publicId}&version=1mock-secret`).digest("hex") };
    const r = await store.finishCut(id, cut.id, stored.updateTime, history, skip ? { skip: true } : { upload }, assets); history = r.messages; return r;
  };
  for (const cut of c.cuts!) await finish(cut);
  const turnKey = c.cuts![0].turnKey!;
  let calls = 0, counted = 0;
  const review = async (verdicts: unknown, options: { manual?: boolean; tokens?: number; fail?: boolean; stop?: string } = {}) => {
    const stored = await store.drafts.getOwn(id);
    const r = await runPictureCheck({ id, updateTime: stored.updateTime, history, turnKey, manual: options.manual ?? false }, store, {
      count: async request => {
        counted++;
        assert.equal(request.messages.length, 1); assert.equal(request.messages[0].role, "user");
        assert.deepEqual(request.tools?.map(t => "name" in t ? t.name : ""), ["review_picture_cuts"]);
        assert.deepEqual(request.thinking, { type: "adaptive" }); assert.deepEqual(request.output_config, { effort: "low" });
        assert.equal(request.max_tokens, pictureCheckOutputTokens(count));
        assert.doesNotMatch(JSON.stringify(request), /cache_control|tool_result|registered-chat-secret/);
        assert.ok(JSON.stringify(request.messages[0]).includes(image.source.type === "base64" ? image.source.data : ""));
        return options.tokens ?? 6000;
      },
      final: async request => { calls++; assert.ok(request.max_tokens * 20 <= 500_000); if (options.fail) throw new Error("mock network failure"); return result([{ type: "tool_use", id: "review-1", name: "review_picture_cuts", input: { verdicts }, caller: { type: "direct" } }], options.stop); },
    }, AbortSignal.timeout(5000), assets);
    history = r.messages; return r;
  };
  return { id, store, net, assets, review, finish, turnKey, source, result, get history() { return history; }, set history(v) { history = v; }, get calls() { return calls; }, get counted() { return counted; } };
}
