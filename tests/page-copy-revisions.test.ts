import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { locales, type Localized } from "@/lib/i18n";
import {
  DEFAULT_HOME_PAGE,
  DEFAULT_ABOUT_PAGE,
  DEFAULT_VIP_PAGE,
  parseHomePage,
  parseAboutPage,
  parseVipPage,
  parseLocalizedText,
} from "@/lib/pages";

// These are stored inputs from before the founder's review, not site copy.
const oldHero: Localized = {
  az: "Gürcüstanda yüksək gəlirli daşınmaz əmlak və investisiya portfeli",
  tr: "Gürcistan'da yüksek getirili gayrimenkul ve yatırım portföyü",
  en: "High-Yield Real Estate & Investment Portfolio in Georgia",
  ka: "შემოსავლიანი ინვესტიცია საქართველოს პრემიუმ უძრავ ქონებაში",
  ru: "Высокодоходная недвижимость и инвестиционный портфель в Грузии",
};

describe("the founder's page copy review", () => {
  it("corrects saved home copy in all five languages and is stable on the next save", () => {
    const page = parseHomePage({ heroTitle: oldHero });
    assert.deepEqual(page.heroTitle, DEFAULT_HOME_PAGE.heroTitle);
    assert.deepEqual(parseHomePage(page), page);
  });

  it("keeps unrelated office text, including a sentence with an old heading inside it", () => {
    const custom = { ...oldHero, ka: "ოფისის ახალი სათაური", en: `Our notes: ${oldHero.en}` };
    const page = parseHomePage({ heroTitle: custom });
    assert.equal(page.heroTitle.ka, custom.ka);
    assert.equal(page.heroTitle.en, custom.en);
    assert.equal(page.heroSubtitle.en, DEFAULT_HOME_PAGE.heroSubtitle.en);
  });

  it("corrects saved list rows without changing their order or unrelated rows", () => {
    const custom = Object.fromEntries(locales.map(locale => [locale, "Another office principle"])) as Localized;
    const page = parseAboutPage({ principles: [
      { title: custom, body: custom },
      { title: { ...custom, ka: "საბუთებს ჩვენ ვაგვარებთ", en: "We handle the paperwork" }, body: custom },
    ] });
    assert.deepEqual(page.principles[0], { title: custom, body: custom });
    assert.equal(page.principles[1].title.ka, DEFAULT_ABOUT_PAGE.principles[2].title.ka);
    assert.equal(page.principles[1].title.en, DEFAULT_ABOUT_PAGE.principles[2].title.en);
    assert.deepEqual(page.principles[1].body, custom);
  });

  it("recognises both the document's wording and the actual older VIP link wording", () => {
    for (const en of [
      "Your personal link to the full collection. New projects are added to it automatically.",
      "A personal link to the whole collection. New projects are added to it automatically.",
    ]) {
      const steps = structuredClone(DEFAULT_VIP_PAGE.steps);
      steps[3].body.en = en;
      const page = parseVipPage({ steps });
      assert.equal(page.steps[3].body.en, DEFAULT_VIP_PAGE.steps[3].body.en);
      assert.deepEqual(page.steps[2], DEFAULT_VIP_PAGE.steps[2]);
    }
  });

  it("keeps the existing source-language requirement and excludes other content models", () => {
    assert.deepEqual(parseHomePage({ heroTitle: { en: oldHero.en } }).heroTitle, DEFAULT_HOME_PAGE.heroTitle);
    assert.deepEqual(parseLocalizedText(oldHero, DEFAULT_HOME_PAGE.heroTitle, 160), oldHero);
  });

  it("removes em dashes from text pasted into the panel in every language", () => {
    const pasted = Object.fromEntries(locales.map(locale => [locale, "Office copy — pasted from Word"])) as Localized;
    const page = parseHomePage({ heroTitle: pasted });
    for (const locale of locales) assert.equal(page.heroTitle[locale], "Office copy - pasted from Word");
  });
});
