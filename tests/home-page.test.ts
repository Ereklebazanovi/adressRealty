import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { locales, type Localized } from "@/lib/i18n";
import {
  DEFAULT_HOME_PAGE,
  HOME_SECTIONS,
  MAX_HOME_STATS,
  homeSection,
  parseHomePage,
} from "@/lib/pages";

const ka = (text: string): Localized => ({ az: "", tr: "", en: "", ka: text, ru: "" });

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => strings(entry, out));
  else if (value && typeof value === "object") Object.values(value).forEach((entry) => strings(entry, out));
  return out.filter(Boolean);
}

describe("parseHomePage", () => {
  it("is the site as it was when nothing is stored", () => {
    assert.deepEqual(parseHomePage(undefined), DEFAULT_HOME_PAGE);
    assert.deepEqual(parseHomePage({}), DEFAULT_HOME_PAGE);
  });

  it("takes what the office saved and keeps the rest", () => {
    const page = parseHomePage({
      heroTitle: ka("ახალი სათაური"),
      faq: [{ title: ka("კითხვა?"), body: ka("პასუხი.") }],
    });
    assert.equal(page.heroTitle.ka, "ახალი სათაური");
    assert.equal(page.faq.length, 1);
    assert.deepEqual(page.advantages, DEFAULT_HOME_PAGE.advantages);
    assert.deepEqual(page.contactTitle, DEFAULT_HOME_PAGE.contactTitle);
  });

  it("keeps the video until a photo is uploaded, and only an uploaded one", () => {
    assert.equal(DEFAULT_HOME_PAGE.heroImage, "");
    const uploaded = "https://res.cloudinary.com/demo/image/upload/v1/pages/hero.jpg";
    assert.equal(parseHomePage({ heroImage: uploaded }).heroImage, uploaded);
    assert.equal(parseHomePage({ heroImage: "https://example.com/hero.jpg" }).heroImage, "");
  });

  it("hides the figures when the office empties them, and holds at most four", () => {
    assert.deepEqual(parseHomePage({ stats: [] }).stats, []);
    const five = Array.from({ length: 5 }, (_, i) => ({ title: ka(`${i}`), body: ka("x") }));
    assert.equal(parseHomePage({ stats: five }).stats.length, MAX_HOME_STATS);
  });

  it("does not let an emptied FAQ or reasons list blank the section", () => {
    const page = parseHomePage({ faq: [], advantages: [{ title: ka(""), body: ka("x") }] });
    assert.deepEqual(page.faq, DEFAULT_HOME_PAGE.faq);
    assert.deepEqual(page.advantages, DEFAULT_HOME_PAGE.advantages);
  });
});

describe("homeSection", () => {
  it("hands a section only its own fields", () => {
    for (const [id, keys] of Object.entries(HOME_SECTIONS)) {
      const section = homeSection(DEFAULT_HOME_PAGE, id as keyof typeof HOME_SECTIONS);
      assert.deepEqual(Object.keys(section).sort(), [...keys].sort());
    }
  });

  it("covers every field but the figures, which go to the band by themselves", () => {
    const covered = new Set<string>(Object.values(HOME_SECTIONS).flat());
    const left = Object.keys(DEFAULT_HOME_PAGE).filter((key) => !covered.has(key));
    assert.deepEqual(left, ["stats"]);
  });
});

describe("the default home copy", () => {
  it("is written in all five languages", () => {
    const { heroImage, ...rest } = DEFAULT_HOME_PAGE;
    assert.equal(heroImage, "");
    for (const value of Object.values(rest)) {
      const fields: Localized[] = Array.isArray(value)
        ? value.flatMap((block) => [block.title, block.body])
        : [value];
      for (const field of fields) {
        for (const locale of locales) assert.ok(field[locale].trim(), `${locale}: ${field.en}`);
      }
    }
  });

  it("keeps the copy rules", () => {
    for (const text of strings(DEFAULT_HOME_PAGE)) {
      assert.doesNotMatch(text, /—/, `em dash: ${text}`);
      assert.doesNotMatch(text, /boutique|butik|бутик|ბუტიკ/i, text);
      assert.doesNotMatch(text, /ლოტ|(^|[^а-яё])лот/i, text);
      assert.doesNotMatch(text, /Address Realty/, text);
    }
  });
});
