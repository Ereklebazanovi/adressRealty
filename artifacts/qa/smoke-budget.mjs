import assert from "node:assert/strict";
import { reservation, pictureCheckReservation } from "../../lib/assistant/budget.ts";
import { requestFor } from "../../lib/assistant/model.ts";

// Production hashes raw conversation messages, before requestFor adds cache
// directives to its copy. Quoting from SDK messages silently loses a warm
// prefix and can falsely refuse a legitimate tool continuation in the smoke.
export function smokeQuote(phase, ledger, request, rawMessages, tokens, now) {
  if (phase === "check") {
    const q = pictureCheckReservation(ledger, tokens, request.max_tokens);
    return { ...q, upperBound: q.reserve };
  }
  assert.deepEqual(request, requestFor(rawMessages), "The smoke must preserve the exact production request");
  const q = reservation(ledger, rawMessages, tokens, 15, now);
  // Production already reserves the full 1-hour cache-write premium.
  return { ...q, upperBound: q.reserve };
}

// A fresh office-approved attempt does not reset the already billed smoke.
// Keep that receipt separate from the fresh conversation's production ledger.
export function assertSmokeBudget(cap, priorActual, actual, reserve, headroom = 0) {
  for (const amount of [cap, priorActual, actual, reserve, headroom]) assert.ok(Number.isSafeInteger(amount) && amount >= 0);
  const cumulative = priorActual + actual, projected = cumulative + reserve + headroom;
  assert.ok(projected <= cap, "Smoke cumulative cap refused before inference.");
  return { cumulative, projected, remaining: cap - cumulative };
}
