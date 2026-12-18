import "server-only";
import type { MessageParam, Usage, ToolResultBlockParam } from "@anthropic-ai/sdk/resources/messages";
import type { StoredDraft } from "../firebase/project-drafts";
import type { DraftToolCall } from "../project-draft-tools";
import type { AssistantEvent, AssistantLedger, StagedSource } from "./types";
import { asBlocks, requestFor, type AssistantModel } from "./model";
import { hash, historyHash, reservation, settledLedger } from "./budget";
import { CUTS_PER_CONVERSATION, CUTS_PER_TURN, parseCutInput, projectPictureUrls, type CutState, type PictureCut } from "../assistant-cuts";
import { sourceBlocks } from "./files";
import { officeQuestion, officeReply } from "./prompt";
import { usageMicroUsd } from "../ai-import";
import { PROVIDER_COPY, providerFailure } from "./provider-errors";

/** One call, including its completed tools, per HTTP request. The browser
 * persists the checkpoint before starting the next request. A truncated tool
 * response is never executed; paid inference is never automatically retried. */
export type TurnInput = { id: string; updateTime: string; history: MessageParam[]; text: string; sourceIds: string[]; continuation: boolean; nonce: string };
export interface TurnStore {
  getLedger(id: string): Promise<{ value: AssistantLedger; updateTime: string }>;
  claim(id: string, ledger: AssistantLedger, updateTime: string, nonce: string, reserve: number, now: number): Promise<{ value: AssistantLedger; updateTime: string }>;
  putLedger(id: string, ledger: AssistantLedger, updateTime: string): Promise<{ value: AssistantLedger; updateTime: string }>;
  ownSources(id: string): Promise<StagedSource[]>;
  getCuts?(id: string): Promise<{ value: CutState; updateTime: string | null }>;
  checkpointCuts?(id: string, stored: StoredDraft, ledger: AssistantLedger, ledgerTime: string, cuts: PictureCut[], turnKey: string): Promise<{ value: AssistantLedger; updateTime: string; stored: StoredDraft; cuts: PictureCut[] }>;
  drafts: {
    getOwn(id: string): Promise<StoredDraft>;
    apply(id: string, updateTime: string, calls: DraftToolCall[]): Promise<{ draft: StoredDraft["draft"] | null; updateTime: string | null; results: unknown[] }>;
  };
}
/** Another device continued this conversation since this one last did. Not
 * a paid failure: nothing was counted or claimed, and the next send rebases. */
export class HistoryMismatchError extends Error {
  constructor() { super("საუბარი სხვა მოწყობილობაზეც გაგრძელდა. შეტყობინება ხელახლა გააგზავნეთ: ასისტენტი ბოლო მდგომარეობიდან გააგრძელებს."); }
}
/** A device without this conversation's history (the owner's phone after the
 * laptop, or after the local copy was lost) continues from the shared words.
 * The proposal itself is server-side and current; files read elsewhere are
 * not attached here. Founders review on both devices (2026-10-16). */
export function rebasedHistory(transcript: { role: "user" | "assistant"; text: string }[]): MessageParam[] {
  const words = transcript.map(m => (m.role === "user" ? "Office: " : "Assistant: ") + m.text).join("\n\n").slice(-60_000);
  return [{ role: "user", content: [{ type: "text", text: "This conversation continued from another device. Its earlier visible messages follow; files read there are not attached here. The proposal is current: read it with get_draft before changing it.\n\n" + words }] },
    { role: "assistant", content: [{ type: "text", text: "წინა საუბარი და მიმდინარე შეთავაზება გასაგებია." }] }];
}
/** Line breaks and repeated spaces are how an excerpt gets reflowed, not a
 * different answer; compare words only. */
const officeWords = (text: string) => text.replace(/\s+/gu, " ").trim();
export function parseTurn(value: unknown): TurnInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("საუბრის მოთხოვნა არასწორია.");
  const p = value as TurnInput;
  if (Object.keys(p).some(k => !["id", "updateTime", "history", "text", "sourceIds", "continuation", "nonce"].includes(k))
    || !/^[A-Za-z0-9_-]{1,80}$/.test(p.id) || !/^[A-Za-z0-9_-]{1,80}$/.test(p.nonce)
    || typeof p.updateTime !== "string" || !Array.isArray(p.history) || p.history.length > 150
    || typeof p.text !== "string" || p.text.length > 12_000 || typeof p.continuation !== "boolean"
    || !Array.isArray(p.sourceIds) || p.sourceIds.length > 110 || p.sourceIds.some(id => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
    || (p.continuation ? p.text.length || p.sourceIds.length : !p.text.trim() && !p.sourceIds.length)) throw new Error("საუბრის მოთხოვნა არასწორია.");
  return p;
}
export async function runTurn(input: TurnInput, store: TurnStore, model: AssistantModel, emit: (event: AssistantEvent) => void | Promise<void>, signal: AbortSignal, now = () => Date.now(), deadline = now() + 280_000) {
  const p = parseTurn(input);
  let stored = await store.drafts.getOwn(p.id);
  if (stored.updateTime !== p.updateTime) throw new Error("პროექტი შეიცვალა. განაახლეთ და თავიდან გადაამოწმეთ.");
  let version = await store.getLedger(p.id);
  const cutState = store.getCuts ? (await store.getCuts(p.id)).value : null;
  if (cutState?.cuts.some(c => c.status === "pending")) throw new Error("ჯერ სურათების მომზადება დაასრულეთ ან გამოტოვეთ.");
  if (cutState?.checks?.some(c => c.status === "running" && c.startedAt > now() - 300_000)) throw new Error("სურათების შემოწმება ჯერ მიმდინარეობს.");
  if (version.value.historyHash !== historyHash(p.history)) throw new HistoryMismatchError();
  if (p.continuation && (p.history.at(-1)?.role !== "user" || !asBlocks(p.history.at(-1)!.content).some(b => b.type === "tool_result"))) throw new Error("გასაგრძელებელი წაკითხვა ვერ მოიძებნა.");
  const sources = await store.ownSources(p.id), selected = p.sourceIds.map(id => sources.find(s => s.id === id));
  if (selected.some(s => !s)) throw new Error("ფაილი ამ საუბარს არ ეკუთვნის.");
  const officeNames = () => [stored.draft.project.name, stored.draft.project.developer, stored.draft.slug,
    ...stored.draft.sourceFiles, ...sources.map(source => source.name), ...stored.draft.project.plans.map(plan => plan.boardPlan ?? "")]
    .flatMap(name => [name, name.match(/^.*?\.(?:pdf|xlsx|xls|csv|docx|txt|png|jpe?g|webp)/i)?.[0] ?? "", ...name.split(" · ").map(part => part.trim())]);
  const messages = structuredClone(p.history);
  const answers = stored.draft.questions.filter(q => q.answer !== null).map(q => ({ question: q.question, answer: q.answer }));
  const officeText = p.text.trim() || "წაიკითხეთ არჩეული ფაილები და მოამზადეთ პროექტის შეთავაზება.";
  // Recorded answers travel in their own block, before the office's words.
  // Appended to them, they made resolve_question's verbatim check fail on
  // every answer after the first (NEXT Oriental, 2026-10-16): the model had
  // to copy this JSON too, never did, and the questions stayed open.
  const recorded = answers.length ? [{ type: "text" as const, text: "Office answers already recorded in this proposal:\n" + JSON.stringify(answers) }] : [];
  // A conversation can open already on a published project's edit (the office
  // wrote a change after publishing). Say so, or the model looks for it again.
  const opened = !p.history.length && stored.draft.kind === "edit" ? [{ type: "text" as const, text: `This conversation opens the published project ${stored.draft.slug} ("${stored.draft.project.name}") for editing. Make the office's change directly; start_edit is not needed.` }] : [];
  if (!p.continuation) messages.push({ role: "user", content: [...sourceBlocks(selected as StagedSource[]), ...opened, ...recorded, { type: "text", text: officeText }] });
  // IDs keep PDFs/images small; selected workbook text still expands here.
  // Leave room for the complete response, review and the next request before
  // spending, rather than lose the paid checkpoint at the platform boundary.
  if (Buffer.byteLength(JSON.stringify(messages), "utf8") > 2_800_000) throw new Error("ამ საუბარში მეტისმეტად ბევრი ტექსტია. ნაკლები ფურცელი აირჩიეთ ან ცალკე საუბარი გახსენით; წაკითხვა არ დაწყებულა.");
  // A reading copy lives 24 hours. An expired one is replaced by a note
  // rather than stopping the conversation: a founder answering the next day
  // used to find the chat locked. What was read from it is already in the
  // history; the thinking bound to the old prefix is dropped by the model call.
  const live = (id: string) => { const source = sources.find(s => s.fileId === id); return !!source && source.createdAt > now() - 86_400_000; };
  for (const message of messages) {
    if (typeof message.content === "string") continue;
    message.content = message.content.map(b => (b.type === "image" || b.type === "document") && b.source.type === "file" && !live(b.source.file_id)
      ? { type: "text" as const, text: "[This file's reading copy expired after 24 hours. What was read from it is above. If you need it again, ask the office to attach it again.]" } : b) as typeof message.content;
  }
  const referenced = new Set(messages.flatMap(m => asBlocks(m.content).flatMap(b => (b.type === "image" || b.type === "document") && b.source.type === "file" ? [b.source.file_id] : [])));
  const officeTurn = [...messages].reverse().find(m => m.role === "user" && !asBlocks(m.content).some(b => b.type === "tool_result"));
  const turnKey = historyHash(messages.slice(0, officeTurn ? messages.indexOf(officeTurn) + 1 : messages.length));
  const sourceRowCounts = officeTurn ? asBlocks(officeTurn.content).flatMap(b => b.type === "text" ? [...b.text.matchAll(/^Source .*table rows (\d+)\./gm)].map(m => Number(m[1])) : []) : [];
  // Sum, not the largest sheet: a workbook arrives as one source per sheet,
  // and Tbilisi Acres (8 sheets of 51-68 rows, 2026-10-08) got the small
  // allowance and was cut off mid-way through its apartments.
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const rows = Math.max(sum(selected.map(s => s!.rows)), sum(sourceRowCounts));
  await emit({ type: "progress", message: "ფასდება საუბრის ხარჯი" });
  const inputTokens = await model.count(requestFor(messages), signal);
  if (!Number.isInteger(inputTokens) || inputTokens < 1) throw new Error("ხარჯის შეფასება ვერ მოხერხდა. წაკითხვა არ დაწყებულა.");
  const quote = reservation(version.value, messages, inputTokens, rows, now());
  version = await store.claim(p.id, version.value, version.updateTime, p.nonce, quote.reserve, now());
  let usage: Usage | null = null;
  let checkpointMessages = messages;
  let settled = false;
  try {
    await emit({ type: "progress", message: "იკითხება ფაილები და მზადდება შეთავაზება" });
    const names = [...new Set(selected.map(s => s!.name))];
    const readingFiles = names.length > 3 ? ["all-files"] : names;
    for (const name of readingFiles) await emit({ type: "work", id: `file:${name}`, label: name === "all-files" ? "ფაილების წაკითხვა" : /price|ფას|цен/i.test(name) ? "ფასების სიის წაკითხვა" : `${name}: წაკითხვა`, status: "working" });
    if (!readingFiles.length) await emit({ type: "work", id: "proposal", label: "პროექტის შემოწმება", status: "working" });
    const result = await model.final(requestFor(messages, quote.maxOutput), signal);
    usage = result.usage;
    for (const name of readingFiles) await emit({ type: "work", id: `file:${name}`, label: name === "all-files" ? "ფაილები წაკითხულია" : /price|ფას|цен/i.test(name) ? "ფასების სია წაკითხულია" : `${name}: წაკითხულია`, status: "done" });
    // Emit full thinking/signatures before the tools, not just visible text.
    // The browser persists events in order before any paid continuation and
    // hides thinking itself; no paid repair is needed for a bad visible reply.
    await emit({ type: "message", message: result });
    checkpointMessages = [...messages, { role: "assistant", content: result.content }];
    const calls = result.content.filter(b => b.type === "tool_use");
    const toolResults: ToolResultBlockParam[] = [];
    const cuts: PictureCut[] = [], hasCutCalls = calls.some(c => c.name === "cut_page_picture");
    let conflict = false;
    if (result.stop_reason === "tool_use") {
      if (!calls.length || calls.length > 50) throw new Error("წაკითხვის პასუხი ვერ დადასტურდა. მიღებული შეთავაზება შეამოწმეთ.");
      for (const call of calls) {
        await emit({ type: "progress", message: "მოწმდება პროექტის მონაცემები" });
        const workId = call.name === "set_units" ? "apartments" : call.name === "cut_page_picture" ? "pictures" : "proposal";
        await emit({ type: "work", id: workId, label: workId === "apartments" ? "ბინების შემოწმება" : workId === "pictures" ? "სურათების არჩევა" : "პროექტის მონაცემების შემოწმება", status: "working" });
        // The same strict dispatcher and owner-scoped stage 1 store validate
        // every call. Each successful change survives a later refused call.
        try {
          if (conflict || signal.aborted || now() > deadline - 15_000) throw new Error("Stop tools with enough time left to settle/checkpoint.");
          if (call.name === "cut_page_picture") {
            try {
              if (!store.checkpointCuts || !cutState) throw new Error("Local picture completion unavailable.");
              const input = parseCutInput(call.input), source = sources.find(s => s.id === input.source_id);
              if (!source || source.page < 1 || source.kind === "text" || !(source.kind === "pdf" || source.pdfPage) || !source.fileId || !referenced.has(source.fileId)) throw new Error("Use a visual PDF page already seen in this conversation; text-only or foreign pages cannot be cut.");
              if (cuts.length + (cutState.turnKey === turnKey ? cutState.turnCount : 0) >= CUTS_PER_TURN || cuts.length + cutState.total >= CUTS_PER_CONVERSATION) throw new Error("Cut limit reached: 40 per office turn, 200 per conversation. Do not retry.");
              const id = hash({ conversation: p.id, tool: call.id });
              if (cutState.cuts.some(c => c.id === id) || cuts.some(c => c.id === id)) throw new Error("Repeated cut ID. Do not retry.");
              const cut: PictureCut = { id, turnKey, toolId: call.id, sourceId: source.id, sourcePartId: source.partId, name: source.name, page: source.page, input,
                publicId: `address-realty/projects/assistant/${stored.draft.ownerUid}/${p.id}/${id}`, deliveryType: stored.draft.project.visibility === "vip" ? "authenticated" : "upload", uploadRequested: false, url: "", status: "pending" };
              cut.result = JSON.stringify({ ok: true, _cutPending: id, message: "Browser will prepare this chosen picture locally. No inference continuation; no automatic retry." });
              cuts.push(cut); toolResults.push({ type: "tool_result", tool_use_id: call.id, content: cut.result });
              await emit({ type: "work", id: workId, label: "სურათები არჩეულია", status: "done" });
            } catch (error) { toolResults.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: error instanceof Error ? error.message : "Picture request refused; no retry." }); }
            continue;
          }
          const question = call.input as { question?: unknown };
          let toolInput = call.input;
          if (call.name === "ask_office") {
            // Formatting a valid question must not become a paid repair:
            // Downtown's "Which area? Please name the source." was refused
            // merely because reply normalization inserted a newline.
            const plain = officeQuestion(question?.question, officeNames());
            if (plain === null) {
              toolResults.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: "Ask the office a short plain Georgian question without technical terms." }); continue;
            }
            toolInput = { ...(call.input as Record<string, unknown>), question: plain };
          }
          const answer = call.input as { answer?: unknown };
          const latestOfficeText = officeTurn ? asBlocks(officeTurn.content).at(-1) : undefined;
          // An exact excerpt, not the whole message: a founder answers three
          // questions in one message, or inside a long instruction longer
          // than the answer field, and each answer is a part of it.
          if (call.name === "resolve_question" && (latestOfficeText?.type !== "text" || typeof answer?.answer !== "string" || !answer.answer.trim() || !officeWords(latestOfficeText.text).includes(officeWords(answer.answer)))) {
            toolResults.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: "answer must be an exact excerpt of the latest office message. Never infer an office answer." }); continue;
          }
          const urls = call.name === "add_photos" || call.name === "add_layout_images" || call.name === "set_plan_names" ? JSON.stringify(call.input).match(/https:\/\/res\.cloudinary\.com\/[^"\s]+/g) ?? [] : [];
          // Completed cuts enter the proposal atomically. An unused prior cut
          // cannot be re-adopted while cleanup is deleting its original.
          const registered = projectPictureUrls(stored.draft);
          if (urls.some(url => url.includes("/projects/assistant/") && !registered.has(url))) {
            toolResults.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: "Use only exact registered picture-cut originals belonging to this proposal. No arbitrary paths, transformations or foreign assets." }); continue;
          }
          const applied = await store.drafts.apply(p.id, stored.updateTime, [{ name: call.name as DraftToolCall["name"], input: toolInput }]);
          if (applied.draft && applied.updateTime) stored = { draft: applied.draft, updateTime: applied.updateTime };
          toolResults.push({ type: "tool_result", tool_use_id: call.id, content: JSON.stringify(applied.results[0]) });
          const outcome = applied.results[0];
          if (outcome && typeof outcome === "object" && "ok" in outcome && outcome.ok === true) await emit({ type: "work", id: workId, label: workId === "apartments" ? "ბინები შემოწმებულია" : "პროექტის მონაცემები შემოწმებულია", status: "done" });
        } catch {
          conflict = true;
          toolResults.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: "Proposal changed or could not be written. Stop and ask the broker to refresh/review. No retry." });
        }
      }
      checkpointMessages.push({ role: "user", content: toolResults });
    }
    // A max_tokens/tool truncation has no executable batch. It remains a
    // paid receipt and an explicit stop, never an automatic continuation.
    const truncated = result.stop_reason === "max_tokens" || (calls.length > 0 && result.stop_reason !== "tool_use");
    if (truncated && calls.length) checkpointMessages.push({ role: "user", content: calls.map(call => ({ type: "tool_result", tool_use_id: call.id, is_error: true, content: "Truncated response; this tool was not executed." })) });
    const ledger = settledLedger(version.value, quote.reserve, usage, checkpointMessages, messages, now());
    let checkpointCuts: PictureCut[] | undefined;
    if (cuts.length && store.checkpointCuts) {
      const saved = await store.checkpointCuts(p.id, stored, ledger, version.updateTime, cuts, turnKey);
      version = saved; stored = saved.stored; checkpointCuts = saved.cuts;
    } else version = await store.putLedger(p.id, ledger, version.updateTime);
    settled = true;
    const text = result.content.filter(b => b.type === "text").map(b => b.text).join("\n");
    const reply = conflict ? "პროექტი შეიცვალა ან შეთავაზება ვერ განახლდა. წაკითხვა შეჩერებულია; განაახლეთ და გადაამოწმეთ მიღებული მონაცემები." : truncated ? "პასუხი სრულად ვერ დასრულდა. მიღებული მონაცემები შენარჩუნებულია; შეამოწმეთ შეთავაზება და გასაგრძელებლად თავად მოგვწერეთ." : text ? officeReply(text, officeNames()) : "";
    await emit({ type: "checkpoint", messages: checkpointMessages, stored, ledger: version.value, usage,
      cost: Math.ceil(usageMicroUsd({ ...usage, cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0, cache_read_input_tokens: usage.cache_read_input_tokens ?? 0 })),
      continue: !conflict && !truncated && !hasCutCalls && result.stop_reason === "tool_use", reply: hasCutCalls && !reply ? cuts.length ? "არჩეული სურათები მზადდება. შეთავაზებაში შეამოწმეთ." : "სურათის მონაკვეთი ვერ დადასტურდა. მონაცემები გადაამოწმეთ; უკეთესი სურათი ჩატში სთხოვეთ." : reply, ...(checkpointCuts ? { cuts: checkpointCuts } : {}) });
  } catch (error) {
    // A complete response can be charged even if a tool/write fails. Unknown
    // inference keeps the reservation. A failed settlement leaves the claim
    // intact too; no second model call is made to repair a network failure.
    // The office sees one plain line; the reason is logged by message only
    // (no document content), since this path hid the cut-checkpoint refusal.
    console.error("assistant turn failed after inference:", (error as { status?: number })?.status ?? "", error instanceof Error ? error.message.slice(0, 300) : "");
    const ledger = settled ? version.value : settledLedger(version.value, quote.reserve, usage, checkpointMessages, messages, now());
    const saved = settled ? version : await store.putLedger(p.id, ledger, version.updateTime).catch(() => null);
    // A refusal of the call itself (empty balance, account limit, busy
    // service) gets the same plain reason as one refused before the claim;
    // it used to reach the office as the generic line below.
    const refused = usage === null ? providerFailure(error) : PROVIDER_COPY.generic;
    await emit({ type: "error", message: refused !== PROVIDER_COPY.generic ? refused : "წაკითხვა შეწყდა. მიღებული მონაცემები და ხარჯი გადაამოწმეთ; ავტომატურად აღარ გამეორდება.", ...(saved ? { ledger: saved.value } : {}) });
  }
}
