import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import type { PictureCheck, PictureCut } from "../assistant-cuts";

/** A lost free response is reconstructed from verdicts and cut receipts,
 * without persisting conversation history or private derivative pixels. */
export function appendCheckResult(history: MessageParam[], check: PictureCheck, cuts: PictureCut[]): MessageParam[] {
  const recuts = cuts.filter(c => c.recutOf && check.cutIds.includes(c.recutOf));
  const messages: MessageParam[] = [...history, { role: "assistant", content: [
    { type: "text", text: check.summary! },
    ...recuts.map(c => ({ type: "tool_use" as const, id: c.toolId, name: "cut_page_picture", input: JSON.parse(JSON.stringify(c.input, (_key, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)) })),
  ] }];
  if (recuts.length) messages.push({ role: "user", content: recuts.map(c => ({ type: "tool_result", tool_use_id: c.toolId, content: c.result!, ...(JSON.parse(c.result!).ok === false ? { is_error: true } : {}) })) });
  return messages;
}
