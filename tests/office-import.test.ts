import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PROJECT_STEPS } from "@/lib/project-onboarding";

/** The temporary AI route must not creep back into the founders' screens. */
const root = fileURLToPath(new URL("../", import.meta.url));
const source = (path: string) => readFileSync(join(root, path), "utf8");

describe("office workbook import and isolated AI reader", () => {
  it("office project screens use the plain reader without importing package-import", () => {
    for (const path of ["components/admin/project-editor.tsx", "components/admin/availability-admin.tsx"]) {
      const code = source(path);
      assert.doesNotMatch(code, /from\s+["'][^"']*package-import["']/);
      assert.match(code, /<AvailabilityImport\b/);
    }
    assert.equal(PROJECT_STEPS[0].title, "ბინების ცხრილი");
    assert.match(PROJECT_STEPS[0].hint, /Excel.*CSV/);
    assert.doesNotMatch(PROJECT_STEPS[0].hint, /PDF|AI|ხარჯ|შეფას/);
    assert.match(source("components/admin/project-editor.tsx"), /Excel-ის შაბლონის ჩამოტვირთვა/);
    assert.match(source("components/admin/availability-import.tsx"), /accept="\.xlsx,\.xls,\.csv"/);
  });

  it("the AI page uses the ordinary gated shell and keeps the existing project flow", () => {
    const page = source("app/admin/ai-import/page.tsx");
    assert.match(page, /<AdminShell>/);
    assert.doesNotMatch(page, /readProject|readAdminPortfolio|watchProjects/);
    assert.match(source("components/admin/admin-shell.tsx"), /<AuthGate>/);
    const reader = source("components/admin/ai-import-admin.tsx");
    assert.match(reader, /watchProjects/);
    assert.match(reader, /<ProjectEditor\b/);
    assert.match(reader, /<PackageImport\b/);
  });

  it("no admin page or component links to the isolated AI reader", () => {
    for (const dir of ["app/admin", "components/admin"]) {
      for (const path of readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })) {
        if (!/\.tsx?$/.test(path)) continue;
        assert.doesNotMatch(source(join(dir, path)), /(?:href\s*[=:]|(?:push|replace)\()\s*\{?\s*["'`]\/admin\/ai-import/, path);
      }
    }
  });
});
