import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PROVIDER_COPY, providerFailure } from "../lib/assistant/provider-errors";

describe("Provider refusals in plain Georgian", () => {
  it("names the monthly spend limit the 2026-10-13 test hit", () => {
    const error = Object.assign(new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"You have reached your specified API usage limits. You will regain access on 2026-11-01 at 00:00 UTC."}}'), { status: 400 });
    assert.equal(providerFailure(error), PROVIDER_COPY.limit);
  });
  it("separates an empty balance, a busy service and anything else", () => {
    assert.equal(providerFailure(Object.assign(new Error("Your credit balance is too low to access the Anthropic API."), { status: 400 })), PROVIDER_COPY.balance);
    assert.equal(providerFailure(Object.assign(new Error("Overloaded"), { status: 529 })), PROVIDER_COPY.busy);
    assert.equal(providerFailure(Object.assign(new Error("rate limited"), { status: 429 })), PROVIDER_COPY.busy);
    assert.equal(providerFailure(new Error("socket hang up")), PROVIDER_COPY.generic);
  });
  it("never shows the provider's own words", () => {
    // "AI" is the one Latin word the office knows the assistant by.
    for (const copy of Object.values(PROVIDER_COPY)) assert.match(copy.replaceAll("AI", ""), /^[^A-Za-z]*$/u);
  });
});
