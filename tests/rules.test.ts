import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/*
 * The rules file cannot be compiled here - that needs Firebase - so these are
 * the structural checks that would have caught the one broken publish so far
 * (2026-09-27): an edit pasted the end of the file into the middle of a rule,
 * which left two catch-all blocks and an unbalanced parenthesis. `firebase
 * deploy` refused it, so nothing went live, but the repo held a ruleset that
 * could not be published until somebody read the compiler's line numbers.
 */
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
// Comments out, and string literals emptied, so brackets inside neither count.
const code = rules
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\/\/.*$/gm, "")
  .replace(/'[^'\n]*'/g, "''");

describe("firestore.rules structure", () => {
  it("balances its braces, brackets and parentheses", () => {
    for (const [open, close] of [["{", "}"], ["[", "]"], ["(", ")"]]) {
      let depth = 0;
      for (const char of code) {
        if (char === open) depth++;
        if (char === close) depth--;
        assert.ok(depth >= 0, `a ${close} closes nothing`);
      }
      assert.equal(depth, 0, `unclosed ${open}`);
    }
  });

  it("has exactly one catch-all, and it comes last", () => {
    const catchAlls = code.match(/match \/\{document=\*\*\}/g) ?? [];
    assert.equal(catchAlls.length, 1);
    const last = code.lastIndexOf("match /");
    assert.equal(code.indexOf("match /{document=**}"), last);
  });

  it("matches each collection once", () => {
    const collections = [...code.matchAll(/match \/(\w+)\/\{/g)].map((m) => m[1]);
    assert.deepEqual(collections, [...new Set(collections)]);
  });
});
