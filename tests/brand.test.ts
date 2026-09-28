import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { site } from "@/lib/site";
import { DOWNLOAD_NAMES } from "@/lib/files";
import { sendEmail } from "@/lib/email";
import { parseVipPage } from "@/lib/pages";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("the owner's one-d brand spelling", () => {
  it("is the site, share and download identity", () => {
    assert.equal(site.name, "Adress Realty");
    assert.match(DOWNLOAD_NAMES["bank-details"], /^Adress-Realty-/);
    assert.equal(site.domain, "adressrealty.com");
  });

  it("leaves no old brand in page copy, metadata, mail or OG sources", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    for (const dir of ["app", "components", "lib"]) {
      for (const file of sourceFiles(join(root, dir))) {
        const source = readFileSync(file, "utf8");
        assert.doesNotMatch(source, /Address Realty|\bADDRESS\b/, file);
      }
    }
    assert.doesNotMatch(readFileSync(join(root, ".env.example"), "utf8"), /Address Realty/);
  });

  it("corrects already-saved page copy without changing the stored document", () => {
    const old = { eyebrow: { ka: "Address Realty VIP", en: "Address Realty VIP" } };
    const parsed = parseVipPage(old);
    assert.equal(parsed.eyebrow.ka, "Adress Realty VIP");
    assert.equal(parsed.eyebrow.en, "Adress Realty VIP");
    assert.equal(old.eyebrow.ka, "Address Realty VIP");
  });

  it("corrects an old configured From display name before sending", async () => {
    const oldFetch = globalThis.fetch;
    const oldKey = process.env.RESEND_API_KEY;
    let from = "";
    try {
      process.env.RESEND_API_KEY = "test";
      globalThis.fetch = (async (_url, init) => {
        from = (JSON.parse(String(init?.body)) as { from: string }).from;
        return Response.json({ id: "test" });
      }) as typeof fetch;
      await sendEmail({
        from: "Address Realty <info@adressrealty.com>",
        to: ["client@example.test"], subject: "test", html: "test", text: "test",
      });
      assert.equal(from, "Adress Realty <info@adressrealty.com>");
    } finally {
      globalThis.fetch = oldFetch;
      if (oldKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = oldKey;
    }
  });
});
