import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { locales, type Localized } from "@/lib/i18n";
import { DEFAULT_ABOUT_PAGE, parseAboutPage } from "@/lib/pages";

const ka = (text: string): Localized => ({ az: "", tr: "", en: "", ka: text, ru: "" });

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => strings(entry, out));
  else if (value && typeof value === "object") Object.values(value).forEach((entry) => strings(entry, out));
  return out.filter(Boolean);
}

describe("parseAboutPage", () => {
  it("is the default page when nothing is stored", () => {
    assert.deepEqual(parseAboutPage(undefined), DEFAULT_ABOUT_PAGE);
    assert.deepEqual(parseAboutPage({}), DEFAULT_ABOUT_PAGE);
  });

  it("takes what the office saved and keeps the rest", () => {
    const page = parseAboutPage({
      whoTitle: ka("ჩვენი ისტორია"),
      steps: [{ title: ka("ზარი"), body: ka("") }],
    });
    assert.equal(page.whoTitle.ka, "ჩვენი ისტორია");
    assert.equal(page.steps.length, 1);
    assert.deepEqual(page.principles, DEFAULT_ABOUT_PAGE.principles);
  });

  it("shows no photo until one is uploaded, and only an uploaded one", () => {
    assert.equal(DEFAULT_ABOUT_PAGE.image, "");
    const uploaded = "https://res.cloudinary.com/demo/image/upload/v1/pages/team.jpg";
    assert.equal(parseAboutPage({ image: uploaded }).image, uploaded);
    assert.equal(parseAboutPage({ image: "https://images.unsplash.com/photo-1" }).image, "");
  });
});

describe("the default About copy", () => {
  it("is written in all five languages", () => {
    const fields = [
      DEFAULT_ABOUT_PAGE.eyebrow,
      DEFAULT_ABOUT_PAGE.title,
      DEFAULT_ABOUT_PAGE.lead,
      DEFAULT_ABOUT_PAGE.whoTitle,
      DEFAULT_ABOUT_PAGE.whoBody,
      DEFAULT_ABOUT_PAGE.principlesTitle,
      DEFAULT_ABOUT_PAGE.stepsTitle,
      ...[...DEFAULT_ABOUT_PAGE.principles, ...DEFAULT_ABOUT_PAGE.steps].flatMap((block) => [block.title, block.body]),
    ];
    for (const field of fields) {
      for (const locale of locales) assert.ok(field[locale].trim(), `${locale}: ${field.en}`);
    }
  });

  it("states no figure about the agency: those wait for the client", () => {
    for (const text of strings(DEFAULT_ABOUT_PAGE)) assert.doesNotMatch(text, /\d/, text);
  });

  it("keeps the copy rules", () => {
    for (const text of strings(DEFAULT_ABOUT_PAGE)) {
      assert.doesNotMatch(text, /—/, `em dash: ${text}`);
      assert.doesNotMatch(text, /boutique|butik|бутик|ბუტიკ/i, text);
      // Not `\bлот`: without the u flag `\b` counts Cyrillic as non-word,
      // so that pattern could never match.
      assert.doesNotMatch(text, /ლოტ|(^|[^а-яё])лот/i, text);
      assert.doesNotMatch(text, /confidential|конфиденц|კონფიდენც/i, text);
    }
  });
});
