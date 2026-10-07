import test from "node:test";
import assert from "node:assert/strict";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import { initialLedger, cachePrefixHash, reservation } from "../lib/assistant/budget";
import { requestFor } from "../lib/assistant/model";
import { smokeQuote, assertSmokeBudget } from "../artifacts/qa/smoke-budget.mjs";

test("smoke counts a normal tool continuation with the production raw prefix, without changing the paid request", () => {
  const now = Date.now();
  const first: MessageParam[] = [{ role: "user", content: [{ type: "text", text: "Cut 401, 402, 403 from page 1." }, { type: "document", source: { type: "file", file_id: "file_page_1" } }] }];
  const messages: MessageParam[] = [...first, { role: "assistant", content: [{ type: "tool_use", id: "get-draft", name: "get_draft", input: {} }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "get-draft", content: "proposal ready" }] }];
  const ledger = { ...initialLedger(), spent: 93844, cacheTokens: 11331, cacheAt: now, cacheHash: cachePrefixHash(first), cacheMessages: 1 };
  const request = requestFor(messages), before = structuredClone(request), quote = smokeQuote("cut", ledger, request, messages, 18000, now);
  assert.deepEqual(request, before); assert.equal(request.max_tokens, 16000);
  assert.equal(quote.cached, 11331); assert.equal(quote.upperBound, 383627);
  assert.ok(ledger.spent + quote.upperBound + 100000 <= 600000);
  const incorrect = reservation(ledger, request.messages, 18000, 15, now);
  assert.equal(incorrect.cached, 0);
  assert.ok(ledger.spent + incorrect.reserve + 82800 + 100000 > 600000);
  assert.throws(() => smokeQuote("cut", ledger, { ...request, max_tokens: 2048 }, messages, 18000, now));
});

test("a fresh smoke includes the old receipt and full production reservation in its cumulative cap", () => {
  assert.throws(() => assertSmokeBudget(600000, 93844, 0, 458968, 100000));
  assert.deepEqual(assertSmokeBudget(700000, 93844, 0, 458968, 100000), { cumulative: 93844, projected: 652812, remaining: 606156 });
  assert.equal(assertSmokeBudget(700000, 93844, 93844, 383627, 100000).projected, 671315);
  assert.equal(assertSmokeBudget(700000, 93844, 47188, 458968, 100000).projected, 700000);
  assert.throws(() => assertSmokeBudget(700000, 93844, 47189, 458968, 100000));
  assert.equal(assertSmokeBudget(700000, 210609, 0, 459000).projected, 669609);
  assert.throws(() => assertSmokeBudget(700000, 210609, 459000, 115728));
  assert.equal(assertSmokeBudget(700000, 210609, 73341, 115728).projected, 399678);
});
