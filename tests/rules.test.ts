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

  it("matches each exact rule path once", () => {
    // One owner collection can have separate conversations and claim paths.
    // A duplicate full match is the pasted-rule bug this check guards, not
    // two distinct subcollections under the same owner.
    const paths = [...code.matchAll(/match (\/\S+)\s+\{/g)].map(m => m[1].replace(/\{[^}]+\}/g, "{}"));
    assert.deepEqual(paths, [...new Set(paths)]);
  });
});

/*
 * VIP closed on 2026-09-29: a VIP project, and its availability board, are no
 * longer readable by anyone holding the web key. The site's anonymous read
 * asks for public projects in the query (see `projects-read.test.ts`), which
 * is what lets this rule stand - a rule is not a filter.
 */
function block(collection: string) {
  const start = code.indexOf(`match /${collection}/{`);
  assert.ok(start >= 0, `no ${collection} block`);
  // Past the `{slug}` wildcard to the brace that opens the block.
  const open = code.indexOf("{", code.indexOf("}", start) + 1);
  let depth = 0;
  for (let index = open; index < code.length; index++) {
    if (code[index] === "{") depth++;
    if (code[index] === "}" && --depth === 0) return code.slice(start, index + 1);
  }
  throw new Error(`unclosed ${collection} block`);
}

describe("firestore.rules and VIP", () => {
  it("reads a project only when it is public, or for a broker", () => {
    const projects = block("projects");
    assert.doesNotMatch(projects, /allow (read|get|list)[^;]*:\s*if true/);
    assert.match(
      projects,
      /allow read: if isAdmin\(\) \|\| resource\.data\.visibility == ''/,
    );
  });

  it("gives out an availability board only for a public project", () => {
    const availability = block("availability");
    assert.doesNotMatch(availability, /allow (read|get|list)[^;]*:\s*if true/);
    // A board outlives its deleted project; `exists()` keeps an orphan closed.
    assert.match(
      availability,
      /allow get: if isAdmin\(\)\s*\|\| \(exists\(\/databases\/\$\(database\)\/documents\/projects\/\$\(slug\)\)\s*&& get\(\/databases\/\$\(database\)\/documents\/projects\/\$\(slug\)\)\.data\.visibility == ''\);/,
    );
    assert.match(availability, /allow list: if isAdmin\(\);/);
    assert.match(rules, /\.data\.visibility == 'public';/);
  });
});
