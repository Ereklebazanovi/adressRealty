import "server-only";
import type { MessageParam, Usage } from "@anthropic-ai/sdk/resources/messages";
import { AssistantCutStore } from "./cut-store";
import { asBlocks, requestFor, type AssistantModel } from "./model";
import { hash, reservation, settledLedger } from "./budget";
import { cutAssets, type CutAssets } from "./cut-assets";
import { CUTS_PER_CONVERSATION, type PictureCut } from "../assistant-cuts";
import { parsePictureVerdicts, PICTURE_CRITERIA, pictureCaption } from "../assistant-picture-review";
import { removeDraftPicture } from "../project-draft";
import { usageMicroUsd } from "../ai-import";
import { appendCheckResult } from "./check-history";
const costOf = (usage: Usage) => Math.ceil(usageMicroUsd({ ...usage, cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0, cache_read_input_tokens: usage.cache_read_input_tokens ?? 0 }));

/** Only the post-cut check may start without a new office message. Its durable
 * attempt is consumed before any network work, with one explicit office retry
 * after failure. The check sees server-fetched originals; signed VIP URLs and
 * review-image bytes never cross the response or durable-history boundary. */
export type PictureCheckInput = { id: string; updateTime: string; turnKey: string; history: MessageParam[]; manual: boolean };
export function parsePictureCheck(value: unknown): PictureCheckInput {
  const p = value as PictureCheckInput;
  if (!p || Object.keys(p).some(k => !["id", "updateTime", "turnKey", "history", "manual"].includes(k)) || !/^[A-Za-z0-9_-]{1,80}$/.test(p.id) || !/^[a-f0-9]{64}$/.test(p.turnKey)
    || typeof p.updateTime !== "string" || typeof p.manual !== "boolean" || !Array.isArray(p.history) || p.history.length > 150) throw new Error("სურათების მოთხოვნა არასწორია.");
  return p;
}
export async function pictureCheckMessages(history: MessageParam[], cuts: PictureCut[], draft: Parameters<typeof pictureCaption>[1], assets: CutAssets, signal: AbortSignal): Promise<MessageParam[]> {
  const content: ReturnType<typeof asBlocks> = [{ type: "text", text: `PICTURE CHECK. Use only review_picture_cuts, exactly once, for every cut below. Do not call proposal tools. ${PICTURE_CRITERIA} Each image is the exact registered uploaded picture. Compare it with the source page in the conversation. If a better same-page box is unclear, use doubtful. Reasons must be short plain Georgian.` }];
  for (const cut of cuts) {
    content.push({ type: "text", text: JSON.stringify({ cut_id: cut.id, purpose: cut.input.purpose, target: pictureCaption(cut, draft), input: cut.input, source: cut.name, page: cut.page, unpadded_box: cut.input.box }) });
    content.push(await assets.reviewImage(cut, signal));
  }
  return [...structuredClone(history), { role: "user", content }];
}
export async function runPictureCheck(input: PictureCheckInput, store: AssistantCutStore, model: AssistantModel, signal: AbortSignal, assets = cutAssets(), now = () => Date.now(), cap = 500_000) {
  const p = parsePictureCheck(input);
  // The lower cap exists for the explicitly approved tiny smoke fixture; no
  // browser-controlled parameter can raise the production half-dollar cap.
  if (!Number.isInteger(cap) || cap < 1 || cap > 500_000) throw new Error("Invalid picture-check cap.");
  const begun = await store.beginPictureCheck(p.id, p.updateTime, p.turnKey, p.manual, p.history, now());
  let version = await store.getLedger(p.id), reserve = 0, usage: Usage | null = null, claimed = false, requestMessages = begun.history;
  try {
    const sources = await store.ownSources(p.id);
    const referenced = new Set(begun.history.flatMap(m => asBlocks(m.content).flatMap(b => (b.type === "document" || b.type === "image") && b.source.type === "file" ? [b.source.file_id] : [])));
    if ([...referenced].some(id => !sources.some(s => s.fileId === id && s.createdAt > now() - 86_400_000))) throw new Error("საწყისი გვერდების წაკითხვის ვადა გავიდა. სურათები ოფისში გადაამოწმეთ.");
    requestMessages = await pictureCheckMessages(begun.history, begun.cuts, begun.stored.draft, assets, signal);
    const tokens = await model.count(requestFor(requestMessages), signal);
    if (!Number.isSafeInteger(tokens) || tokens < 1) throw new Error("სურათების ხარჯის შეფასება ვერ მოხერხდა.");
    let quote;
    try { quote = reservation(version.value, requestMessages, tokens, 0, now(), cap); }
    catch { throw new Error("სურათების შემოწმება ხარჯის ან წაკითხვების ზღვარში ვერ ეტევა. სურათები შეუმოწმებელია."); }
    reserve = quote.reserve;
    version = await store.claim(p.id, version.value, version.updateTime, `picture-${hash({ turn: p.turnKey, manual: p.manual })}`, reserve, now()); claimed = true;
    const result = await model.final(requestFor(requestMessages, quote.maxOutput), signal); usage = result.usage;
    const tools = result.content.filter(b => b.type === "tool_use");
    if (result.stop_reason !== "tool_use" || tools.length !== 1 || tools[0].name !== "review_picture_cuts") throw new Error("სურათების შემოწმების პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება.");
    const verdicts = parsePictureVerdicts(tools[0].input, begun.cuts);
    const state = (await store.getCuts(p.id)).value, cuts = structuredClone(state.cuts), recuts: PictureCut[] = [];
    let stored = begun.stored;
    for (const verdict of verdicts) {
      const cut = cuts.find(c => c.id === verdict.cut_id)!;
      cut.review = { verdict: verdict.verdict, reason: verdict.reason };
      if (verdict.verdict === "remove") {
        const outcome = removeDraftPicture(stored.draft, cut.url);
        if (!outcome.result.ok) throw new Error("შეთავაზების სურათი შეიცვალა. თავიდან გადაამოწმეთ.");
        stored = { ...stored, draft: outcome.draft };
      }
      if (verdict.verdict !== "recut") continue;
      // Follow replacements, including later office requests, to prevent a
      // checked lineage from getting another automatic re-cut in this chat.
      const lineage = new Set<string>(); let parent: PictureCut | undefined = cut;
      while (parent && !lineage.has(parent.id)) { lineage.add(parent.id); if (parent.recutOf) break; const old: string | undefined = parent.input.replace_image; parent = old ? cuts.find(c => c.url === old) : undefined; }
      if (parent?.recutOf || state.total + recuts.length >= CUTS_PER_CONVERSATION) {
        cut.review = { verdict: "doubtful", reason: parent?.recutOf ? "ეს სურათი უკვე ხელახლა ამოიჭრა. ოფისში გადაამოწმეთ." : "სურათების ზღვარი მიღწეულია. ეს სურათი ოფისში გადაამოწმეთ." }; continue;
      }
      const id = hash({ pictureCheck: p.turnKey, cut: cut.id });
      const recut: PictureCut = { ...cut, id, toolId: `recut_${id}`, recutOf: cut.id, turnKey: hash({ check: p.turnKey }), input: { ...cut.input, box: verdict.box!, replace_image: cut.url }, publicId: `address-realty/projects/assistant/${store.uid}/${p.id}/${id}`, uploadRequested: false, url: "", status: "pending" };
      delete recut.review; delete recut.ticketAt;
      recut.result = JSON.stringify({ ok: true, _cutPending: id, message: "One checked re-cut. Browser completion only; never check it again." }); recuts.push(recut);
    }
    // Keep a textual result and code-generated pending cuts, not the private
    // derivative message or model thinking bound to that ephemeral message.
    const check = { ...begun.check, summary: `სურათების შემოწმება დასრულდა.\n${verdicts.map(v => `${pictureCaption(begun.cuts.find(c => c.id === v.cut_id)!, stored.draft)}: ${cuts.find(c => c.id === v.cut_id)!.review!.reason}`).join("\n")}` };
    const messages = appendCheckResult(begun.history, check, recuts);
    const ledger = settledLedger(version.value, reserve, usage, messages, requestMessages, now());
    const snapshot = await store.savePictureCheck(p.id, stored, ledger, version.updateTime, check, cuts, recuts);
    return { ...snapshot, messages, usage, cost: costOf(usage), failed: false, unknown: false, reply: "სურათების შემოწმება დასრულდა. შედეგები შეთავაზებაში ნახეთ." };
  } catch (error) {
    if (claimed) await store.putLedger(p.id, settledLedger(version.value, reserve, usage, begun.history, requestMessages, now()), version.updateTime).catch(() => null);
    const reason = error instanceof Error && /[\u10a0-\u10ff]/u.test(error.message) ? error.message : "სურათების შემოწმება ვერ დასრულდა. სურათები შეუმოწმებელია; ავტომატურად აღარ გამეორდება.";
    await store.failPictureCheck(p.id, begun.check, reason);
    return { ...await store.snapshot(p.id), messages: begun.history, usage, cost: usage ? costOf(usage) : 0, reply: reason, failed: true, unknown: claimed && !usage };
  }
}
