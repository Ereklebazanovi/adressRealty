import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dict } from "@/lib/dictionary";
import { PARTNER_TYPES, parsePartner, partnerUrlOf, visiblePartners } from "@/lib/partners";
import { locales } from "@/lib/i18n";

const stored = (extra: Record<string, unknown> = {}) => ({
  name: "  Alliance Travel  ",
  logo: "https://res.cloudinary.com/demo/image/upload/v1/partners/a.png",
  url: "https://alliance.example",
  type: "tour",
  order: 10,
  active: true,
  ...extra,
});

describe("parsePartner", () => {
  it("reads a partner", () => {
    const partner = parsePartner("p1", stored());
    assert.equal(partner?.name, "Alliance Travel");
    assert.equal(partner?.type, "tour");
    assert.equal(partner?.url, "https://alliance.example/");
  });

  it("refuses a nameless partner or a bad id", () => {
    assert.equal(parsePartner("p1", stored({ name: "  " })), null);
    assert.equal(parsePartner("p 1", stored()), null);
  });

  it("reads an unknown type as other, and drops a foreign logo", () => {
    const partner = parsePartner("p1", stored({ type: "casino", logo: "https://evil.example/x.png" }));
    assert.equal(partner?.type, "other");
    assert.equal(partner?.logo, "");
  });

  it("refuses an over-long logo instead of cutting it into a broken URL", () => {
    const long = `https://res.cloudinary.com/demo/image/upload/${"a".repeat(600)}.png`;
    assert.equal(parsePartner("p1", stored({ logo: long }))?.logo, "");
  });
});

describe("partnerUrlOf: only an https link is ever printed", () => {
  it("keeps https and drops everything else", () => {
    assert.equal(partnerUrlOf("https://law.example/ka"), "https://law.example/ka");
    assert.equal(partnerUrlOf("http://law.example"), "");
    assert.equal(partnerUrlOf("javascript:alert(1)"), "");
    assert.equal(partnerUrlOf("law.example"), "");
    assert.equal(partnerUrlOf(42), "");
  });
});

describe("visiblePartners", () => {
  it("shows active partners in the panel's order", () => {
    const a = parsePartner("a", stored({ order: 20 }))!;
    const b = parsePartner("b", stored({ order: 10 }))!;
    const off = parsePartner("c", stored({ order: 5, active: false }))!;
    assert.deepEqual(visiblePartners([a, off, b]).map((p) => p.id), ["b", "a"]);
  });
});

describe("partner types", () => {
  it("each has a name in all five languages", () => {
    for (const type of PARTNER_TYPES) {
      for (const locale of locales) assert.ok(dict.partners.types[type][locale], `${type}/${locale}`);
    }
  });

  it("match the list in firestore.rules", () => {
    const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
    const block = rules.slice(rules.indexOf("match /partners/"));
    const match = block.match(/data\.type in \[([^\]]*)\]/);
    assert.ok(match);
    assert.deepEqual([...match[1].matchAll(/'([^']*)'/g)].map((m) => m[1]), [...PARTNER_TYPES]);
  });
});
