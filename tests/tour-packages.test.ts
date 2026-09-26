import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseLeadInput } from "@/lib/leads";
import { daysLabel, parseTourPackage, visiblePackages } from "@/lib/tour-packages";

const stored = (extra: Record<string, unknown> = {}) => ({
  name: { ka: "ბათუმის ტური", en: "Batumi tour" },
  summary: { ka: "სამი დღე ზღვაზე" },
  includes: [{ ka: "დახვედრა აეროპორტში" }, { en: "no source language" }, "junk"],
  days: 3,
  priceUsd: 1200,
  order: 10,
  active: true,
  ...extra,
});

describe("parseTourPackage", () => {
  it("reads a package and keeps only includes written in Georgian", () => {
    const entry = parseTourPackage("abc123", stored());
    assert.equal(entry?.name.en, "Batumi tour");
    assert.equal(entry?.days, 3);
    assert.equal(entry?.priceUsd, 1200);
    assert.equal(entry?.includes.length, 1);
  });

  it("refuses a package with no Georgian name or an impossible length", () => {
    assert.equal(parseTourPackage("abc123", stored({ name: { en: "only English" } })), null);
    assert.equal(parseTourPackage("abc123", stored({ days: 0 })), null);
    assert.equal(parseTourPackage("abc123", stored({ days: 90 })), null);
    assert.equal(parseTourPackage("bad id!", stored()), null);
  });

  it("reads a missing, zero or nonsense price as on request, never $0", () => {
    for (const priceUsd of [null, 0, -5, "1200", Number.NaN]) {
      assert.equal(parseTourPackage("abc123", stored({ priceUsd }))?.priceUsd, null);
    }
  });

  it("treats a package without the flag as hidden", () => {
    assert.equal(parseTourPackage("abc123", stored({ active: undefined }))?.active, false);
  });
});

describe("visiblePackages", () => {
  it("shows only active packages, in the panel's order", () => {
    const a = parseTourPackage("a", stored({ order: 30 }))!;
    const b = parseTourPackage("b", stored({ order: 10 }))!;
    const hidden = parseTourPackage("c", stored({ order: 20, active: false }))!;
    assert.deepEqual(visiblePackages([a, hidden, b]).map((entry) => entry.id), ["b", "a"]);
  });
});

describe("daysLabel", () => {
  it("counts in each language's grammar", () => {
    assert.equal(daysLabel(1, "en"), "1 day");
    assert.equal(daysLabel(3, "en"), "3 days");
    assert.equal(daysLabel(1, "ru"), "1 день");
    assert.equal(daysLabel(3, "ru"), "3 дня");
    assert.equal(daysLabel(5, "ru"), "5 дней");
    assert.equal(daysLabel(21, "ru"), "21 день");
    assert.equal(daysLabel(3, "ka"), "3 დღე");
    assert.equal(daysLabel(7, "az"), "7 gün");
  });
});

describe("a tour booking's package on the lead", () => {
  const booking = (tourPackage: unknown) =>
    parseLeadInput({
      channel: "form",
      placement: "tour_booking",
      locale: "en",
      path: "/en/tour",
      name: "Dana",
      phone: "972501234567",
      tourPackage,
    });

  it("is kept with its id and Georgian name", () => {
    const result = booking({ id: "abc123", name: "ბათუმის ტური" });
    assert.ok(result.ok);
    assert.deepEqual(result.lead.tourPackage, { id: "abc123", name: "ბათუმის ტური" });
  });

  it("is dropped, never a reason to refuse, when it does not parse", () => {
    for (const bad of [{ id: "bad id!", name: "x" }, { id: "abc" }, "abc", null]) {
      const result = booking(bad);
      assert.ok(result.ok);
      assert.ok(!("tourPackage" in result.lead));
    }
  });
});

describe("firestore.rules and the package documents", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const block = rules.slice(rules.indexOf("match /tourPackages/"), rules.indexOf("allow delete", rules.indexOf("match /tourPackages/")));
  const keys = [...block.slice(block.indexOf("hasOnly([")).matchAll(/'([^']*)'/g)].map((m) => m[1]);

  it("allows exactly the fields the panel writes", () => {
    // `saveTourPackage` in lib/firebase/tour-packages-admin.ts.
    assert.deepEqual(keys.slice(0, 9).sort(), [
      "active",
      "days",
      "includes",
      "name",
      "order",
      "priceUsd",
      "summary",
      "updatedAt",
      "updatedBy",
    ]);
  });
});
