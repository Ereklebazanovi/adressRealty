import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * A layout's `dynamicParams = false` applies to every route below it: with
 * one on `app/[locale]/layout.tsx`, the build recorded `fallback: false` for
 * `/[locale]/projects/[slug]` although that page exported `true`, and every
 * project missing from `generateStaticParams` - each VIP project, and any
 * project published since the last deploy - answered 404 (2026-09-27).
 *
 * Read from the source rather than the build, because the tests do not
 * build: a `false` in any layout under `[locale]` fails here.
 */
function layoutsUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...layoutsUnder(path));
    else if (/^layout\.tsx?$/.test(entry)) out.push(path);
  }
  return out;
}

describe("routes under [locale] can render on demand", () => {
  const root = new URL("../app/[locale]", import.meta.url);

  it("no layout there turns dynamic params off", () => {
    const layouts = layoutsUnder(root.pathname.replace(/^\/([A-Za-z]:)/, "$1"));
    assert.ok(layouts.length > 0);
    for (const layout of layouts) {
      const code = readFileSync(layout, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      assert.doesNotMatch(code, /export\s+const\s+dynamicParams\s*=\s*false/, layout);
    }
  });
});
