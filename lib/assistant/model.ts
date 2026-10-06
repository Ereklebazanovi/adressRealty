import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Message, MessageParam, MessageCreateParamsNonStreaming, ContentBlockParam, Tool } from "@anthropic-ai/sdk/resources/messages";
import { ASSISTANT_SYSTEM } from "./prompt";
import { PROJECT_DRAFT_TOOLS } from "../project-draft-tools";

/** An injected SDK surface makes the complete paid boundary testable without
 * an environment toggle or a mock backdoor in the deployed assistant. */
export interface AssistantModel {
  count(request: MessageCreateParamsNonStreaming, signal: AbortSignal): Promise<number>;
  final(request: MessageCreateParamsNonStreaming, signal: AbortSignal): Promise<Message>;
}
export function requestFor(messages: MessageParam[], maxOutput = 16_000): MessageCreateParamsNonStreaming {
  const copy = structuredClone(messages);
  // Cache the first evidence prefix and the latest full history; cache the
  // system once. Never mutate the messages saved in IndexedDB.
  for (const index of [...new Set([0, copy.length - 1])]) {
    const message = copy[index];
    if (!message) continue;
    if (typeof message.content === "string") message.content = [{ type: "text", text: message.content }];
    const last = message.content.at(-1);
    if (last && last.type !== "thinking" && last.type !== "redacted_thinking") last.cache_control = { type: "ephemeral", ttl: "1h" };
  }
  return { model: "claude-opus-5-5", max_tokens: maxOutput,
    system: [{ type: "text", text: ASSISTANT_SYSTEM, cache_control: { type: "ephemeral", ttl: "1h" } }],
    tools: PROJECT_DRAFT_TOOLS as unknown as Tool[], tool_choice: { type: "auto" },
    thinking: { type: "adaptive" }, output_config: { effort: "medium" }, messages: copy };
}
export function sdkClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("წაკითხვის სერვისი ჯერ მზად არ არის.");
  return new Anthropic({ apiKey, maxRetries: 0, timeout: 240_000 });
}
/*
 * The token-counting endpoint refuses Files API sources ("File sources are
 * not supported", found on the first real conversation, 2026-10-06), and the
 * server no longer holds the bytes to count them inline. So staged files are
 * replaced by a short placeholder for counting and priced at a deliberately
 * high per-part estimate. This only sizes the pre-call reservation; what is
 * charged still comes from the response's usage.
 */
export const FILE_PART_TOKEN_ESTIMATE = 6_000;
export function countableRequest(request: MessageCreateParamsNonStreaming) {
  let fileParts = 0;
  const messages = request.messages.map(message => typeof message.content === "string" ? message : {
    ...message,
    content: message.content.map(block => {
      if ((block.type === "document" || block.type === "image") && block.source.type === "file") {
        fileParts++;
        return { type: "text" as const, text: "[file]" };
      }
      return block;
    }),
  });
  return { request: { ...request, messages }, fileParts };
}
export function sdkModel(client = sdkClient()): AssistantModel {
  return {
    count: async (request, signal) => {
      const { request: countable, fileParts } = countableRequest(request);
      const { max_tokens, output_config, ...input } = countable;
      void max_tokens; void output_config;
      return (await client.messages.countTokens(input, { signal })).input_tokens + fileParts * FILE_PART_TOKEN_ESTIMATE;
    },
    final: async (request, signal) => client.messages.stream(request, { signal }).finalMessage(),
  };
}
export const asBlocks = (content: MessageParam["content"]): ContentBlockParam[] => typeof content === "string" ? [{ type: "text", text: content }] : content;
