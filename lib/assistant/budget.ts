import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Usage, MessageParam } from "@anthropic-ai/sdk/resources/messages";
import type { AssistantLedger } from "./types";
import { usageMicroUsd } from "../ai-import";
import { requestFor } from "./model";
import { signingKey as key } from "../signing-key";

/** Spending records contain only numbers, state and hashes. The seal prevents
 * even an owner-authenticated direct REST edit from resetting the paid total;
 * Firestore preconditions prevent two instances spending the same headroom. */
export const CALL_LIMIT = 25;
export class ConversationCeilingError extends Error {
  constructor() { super("საუბრის ხარჯის ზღვარი მიღწეულია. გასაგრძელებლად შეგიძლიათ ზღვარი გაზარდოთ."); }
}
export const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const canonical = (value: unknown) => JSON.stringify(value, (_key, v) => v && typeof v === "object" && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
/** A record sealed under a different secret: never spendable, and skipped
 * by the lists rather than taking them down (see lib/signing-key.ts). */
export class SealError extends Error {}
export const recordSeal = (scope: string, value: unknown) => createHmac("sha256", key()).update(`assistant-record-v1:${scope}:${canonical(value)}`).digest("hex");
export const historyHash = (messages: MessageParam[]) => hash(messages);
export function cachePrefixHash(messages: MessageParam[]) {
  const { max_tokens, messages: empty, ...prefix } = requestFor([]);
  void max_tokens; void empty;
  // A deploy changing tools, system, model or effort is a different prefix,
  // even if the broker's local messages are byte-for-byte identical.
  return hash({ prefix, messages });
}
export function sealLedger(uid: string, id: string, ledger: AssistantLedger): AssistantLedger {
  const data = { ...ledger, seal: "" };
  return { ...data, seal: createHmac("sha256", key()).update(`assistant-v1:${uid}:${id}:${canonical(data)}`).digest("hex") };
}
export function verifyLedger(uid: string, id: string, ledger: AssistantLedger) {
  const expected = Buffer.from(sealLedger(uid, id, ledger).seal), actual = Buffer.from(ledger.seal ?? "");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw new SealError("ხარჯის ჩანაწერი ვერ დადასტურდა. წაკითხვა არ დაწყებულა.");
}
export function initialLedger(ceilingUsd = Number(process.env.ASSISTANT_CONVERSATION_CEILING_USD ?? 4)): AssistantLedger {
  if (!Number.isFinite(ceilingUsd) || ceilingUsd < 1 || ceilingUsd > 100) throw new Error("აირჩიეთ ხარჯის ზღვარი $1.00-დან $100.00-მდე.");
  return { ceiling: Math.round(ceilingUsd * 1_000_000), spent: 0, reserved: 0, calls: 0, closed: false, published: false,
    historyHash: historyHash([]), cacheTokens: 0, cacheAt: 0, cacheHash: "", cacheMessages: 0, pending: "", pendingAt: 0, seal: "" };
}
function checkLedger(ledger: AssistantLedger) {
  if (ledger.closed) throw new Error("ეს საუბარი დახურულია. გახსენით ახალი საუბარი.");
  if (ledger.calls >= CALL_LIMIT) throw new Error("ამ საუბრის წაკითხვების ზღვარი მიღწეულია. შეთავაზება შენარჩუნებულია: შეამოწმეთ და დაადასტურეთ, ან დამატებითი სამუშაოსთვის ახალი საუბარი გახსენით და დაწერეთ პროექტის სახელი და რა შეიცვალოს.");
  if (ledger.pending) throw new Error("წინა წაკითხვა ჯერ არ დასრულებულა. ავტომატურად აღარ გავიმეორებთ.");
}
export function reservation(ledger: AssistantLedger, messages: MessageParam[], inputTokens: number, tableRows: number, now: number) {
  checkLedger(ledger);
  const cached = ledger.cacheAt > now - 55 * 60_000 && ledger.cacheAt <= now
    && ledger.cacheHash === cachePrefixHash(messages.slice(0, ledger.cacheMessages)) ? Math.min(inputTokens, ledger.cacheTokens) : 0;
  // requestFor marks the evidence/system for a 1-hour cache write ($8/M),
  // not just ordinary input ($4/M). A cold or extended prefix may be written
  // in full, so reserve its higher price before claiming the conversation's
  // headroom. Settlement still charges only the returned usage.
  const inputCost = Math.ceil(cached * 0.2 + Math.ceil((inputTokens - cached) * 1.15) * 8);
  const allowance = tableRows > 150 ? 32_768 : 16_000;
  const remaining = ledger.ceiling - ledger.spent - ledger.reserved - inputCost;
  const maxOutput = Math.min(allowance, Math.floor(remaining / 20));
  if (maxOutput < 1024) throw new ConversationCeilingError();
  return { reserve: inputCost + maxOutput * 20, maxOutput, cached };
}
export function pictureCheckReservation(ledger: AssistantLedger, inputTokens: number, maxOutput: number, cap = 500_000) {
  checkLedger(ledger);
  if (!Number.isSafeInteger(inputTokens) || inputTokens < 1 || !Number.isInteger(maxOutput) || maxOutput < 1024 || maxOutput > 10_000
    || !Number.isInteger(cap) || cap < 1 || cap > 500_000) throw new Error("სურათების ხარჯის შეფასება ვერ მოხერხდა.");
  // Standalone requests have no cache controls and cannot reuse the chat's
  // cached prefix. Reserve fresh input ($4/M), the usual 15% count buffer and
  // the full verdict allowance ($20/M). Refuse rather than truncate verdicts.
  const reserve = Math.ceil(inputTokens * 1.15) * 4 + maxOutput * 20;
  if (reserve > Math.min(cap, ledger.ceiling - ledger.spent - ledger.reserved)) throw new ConversationCeilingError();
  return { reserve, maxOutput, cached: 0 };
}
export function settledLedger(ledger: AssistantLedger, reserve: number, usage: Usage | null, messages: MessageParam[], requestMessages: MessageParam[] | null, now: number): AssistantLedger {
  if (!usage) return { ...ledger, pending: "", pendingAt: 0 }; // Unknown usage keeps its reserved upper bound.
  const cost = Math.ceil(usageMicroUsd({ ...usage, cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0, cache_read_input_tokens: usage.cache_read_input_tokens ?? 0 }));
  const cached = (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const settled = { ...ledger, spent: ledger.spent + cost, reserved: ledger.reserved - reserve, pending: "", pendingAt: 0, historyHash: historyHash(messages) };
  // A standalone picture check changes spending/history, not the cache of
  // the ordinary office conversation. Its original age must keep ticking.
  if (requestMessages === null) return settled;
  return { ...settled,
    ...(cached ? { cacheTokens: cached, cacheAt: now, cacheHash: cachePrefixHash(requestMessages), cacheMessages: requestMessages.length } : { cacheTokens: 0, cacheAt: 0, cacheHash: "", cacheMessages: 0 }) };
}
