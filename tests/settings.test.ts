import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_SETTINGS, gelFromUsd, parseSettings, sameSettings, whatsappHref } from "@/lib/settings";

const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

it("permits every saved site setting in Firestore rules", () => {
  const keys = rules.match(/match \/settings\/\{settingId\}[\s\S]*?hasOnly\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    assert.match(keys, new RegExp(`'${key}'`), `${key} is missing from settings rule`);
  }
});

describe("parseSettings", () => {
  it("falls back to the signed-off values on nothing", () => {
    assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
    assert.deepEqual(parseSettings("garbage"), DEFAULT_SETTINGS);
  });

  it("reads a rate typed as text, to four decimals", () => {
    assert.equal(parseSettings({ usdToGel: "2.65" }).usdToGel, 2.65);
    assert.equal(parseSettings({ usdToGel: 2.123456 }).usdToGel, 2.1235);
  });

  it("treats a rate outside the plausible range as a typo", () => {
    assert.equal(parseSettings({ usdToGel: 27 }).usdToGel, DEFAULT_SETTINGS.usdToGel);
    assert.equal(parseSettings({ usdToGel: 0.1 }).usdToGel, DEFAULT_SETTINGS.usdToGel);
    assert.equal(parseSettings({ usdToGel: "abc" }).usdToGel, DEFAULT_SETTINGS.usdToGel);
  });

  it("keeps one bad field from costing the good ones", () => {
    const parsed = parseSettings({ usdToGel: 2.6, phoneE164: "not a number" });
    assert.equal(parsed.usdToGel, 2.6);
    assert.equal(parsed.phoneE164, DEFAULT_SETTINGS.phoneE164);
  });

  it("lets the second phone line be cleared", () => {
    assert.equal(parseSettings({ phoneAltIntl: "" }).phoneAltIntl, "");
  });

  it("shows only valid social destinations and treats blanks as hidden", () => {
    const parsed = parseSettings({
      instagramUrl: "https://www.instagram.com/adressrealty/",
      facebookUrl: "javascript:alert(1)",
      tiktokUrl: "https://not-tiktok.com/fake",
      youtubeUrl: "",
    });
    assert.equal(parsed.instagramUrl, "https://www.instagram.com/adressrealty/");
    assert.equal(parsed.facebookUrl, "");
    assert.equal(parsed.tiktokUrl, "");
    assert.equal("youtubeUrl" in parsed, false);
    assert.equal(sameSettings(DEFAULT_SETTINGS, parsed), false);
  });
});

describe("gelFromUsd", () => {
  it("rounds to the hundred so the estimate reads as one", () => {
    // The card figure measured on the live site, 2026-09-25.
    assert.equal(gelFromUsd(89_000, 2.6218), 233_300);
    assert.equal(gelFromUsd(210_000, 2.6218), 550_600);
  });
});

describe("whatsappHref", () => {
  it("carries a prefilled message, encoded", () => {
    const href = whatsappHref(DEFAULT_SETTINGS, "გამარჯობა & hi");
    assert.equal(
      href,
      `https://wa.me/${DEFAULT_SETTINGS.whatsappE164}?text=${encodeURIComponent("გამარჯობა & hi")}`,
    );
  });
});
