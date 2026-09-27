import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { locales, type Localized } from "@/lib/i18n";
import {
  DEFAULT_WHY_GEORGIA_PAGE,
  WHY_GEORGIA_PLACES,
  parsePageImage,
  parseWhyGeorgiaPage,
} from "@/lib/pages";
import { PLACEHOLDER_PHOTOS, photoOf, placeLinkOf } from "@/lib/why-georgia";

const ka = (text: string): Localized => ({ az: "", tr: "", en: "", ka: text, ru: "" });
const CLOUDINARY = "https://res.cloudinary.com/demo/image/upload/v1/pages/tbilisi.jpg";

/** Every visitor-facing string of the default page, in every language. */
function defaultStrings(): string[] {
  const out: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(DEFAULT_WHY_GEORGIA_PAGE);
  return out.filter(Boolean);
}

describe("parseWhyGeorgiaPage", () => {
  it("is the default page when nothing is stored", () => {
    assert.deepEqual(parseWhyGeorgiaPage(undefined), DEFAULT_WHY_GEORGIA_PAGE);
    assert.deepEqual(parseWhyGeorgiaPage({}), DEFAULT_WHY_GEORGIA_PAGE);
  });

  it("takes a field saved in Georgian alone, and keeps the rest from the defaults", () => {
    const page = parseWhyGeorgiaPage({ tbilisiTitle: ka("თბილისი") });
    assert.equal(page.tbilisiTitle.ka, "თბილისი");
    assert.deepEqual(page.batumiTitle, DEFAULT_WHY_GEORGIA_PAGE.batumiTitle);
  });

  it("keeps a stored empty list of figures empty, and reads a stored figure", () => {
    assert.deepEqual(parseWhyGeorgiaPage({ facts: [] }).facts, []);
    const facts = parseWhyGeorgiaPage({ facts: [{ title: ka("12%"), body: ka("ზრდა") }] }).facts;
    assert.equal(facts.length, 1);
    assert.equal(facts[0].title.ka, "12%");
  });

  it("falls back to the default points when a stored list is unusable", () => {
    const page = parseWhyGeorgiaPage({ batumiPoints: [{ title: ka("  ") }, "x"] });
    assert.deepEqual(page.batumiPoints, DEFAULT_WHY_GEORGIA_PAGE.batumiPoints);
  });

  it("reads an uploaded photo, and nothing else", () => {
    assert.equal(parseWhyGeorgiaPage({ tbilisiImage: CLOUDINARY }).tbilisiImage, CLOUDINARY);
    assert.equal(parseWhyGeorgiaPage({ tbilisiImage: "https://evil.example/x.jpg" }).tbilisiImage, "");
  });
});

describe("parsePageImage", () => {
  it("refuses a URL too long to store rather than cutting it", () => {
    assert.equal(parsePageImage(`${CLOUDINARY}?${"a".repeat(600)}`), "");
    assert.equal(parsePageImage(42), "");
  });
});

describe("photoOf", () => {
  it("prefers the office's photo and falls back to the temporary one", () => {
    const page = parseWhyGeorgiaPage({ batumiImage: CLOUDINARY });
    assert.equal(photoOf(page, "batumi"), CLOUDINARY);
    assert.equal(photoOf(page, "tbilisi"), PLACEHOLDER_PHOTOS.tbilisi);
  });

  it("has temporary photos the image optimizer will serve", () => {
    // next.config.ts allows images.unsplash.com only with an empty query string.
    for (const place of WHY_GEORGIA_PLACES) {
      const url = new URL(PLACEHOLDER_PHOTOS[place]);
      assert.equal(url.hostname, "images.unsplash.com");
      assert.equal(url.search, "");
    }
  });
});

describe("placeLinkOf", () => {
  const at = (name: string) => ({ location: { ...ka(name), en: "" } });
  const projects = [at("თბილისი"), at("თბილისი"), at("ბათუმი"), at("გუდაური")];

  it("links a city to its filter with the catalogue's own count", () => {
    assert.deepEqual(placeLinkOf(projects, "tbilisi"), { href: "/projects?location=tbilisi", count: 2 });
    assert.deepEqual(placeLinkOf(projects, "batumi"), { href: "/projects?location=batumi", count: 1 });
  });

  it("links Georgia to the whole catalogue", () => {
    assert.deepEqual(placeLinkOf(projects, "georgia"), { href: "/projects", count: 4 });
  });

  it("gives no link at all rather than one to an empty catalogue", () => {
    assert.equal(placeLinkOf([at("გუდაური")], "batumi"), null);
    assert.equal(placeLinkOf([], "georgia"), null);
  });
});

describe("the default page's copy", () => {
  it("is written in all five languages", () => {
    const localized = [
      DEFAULT_WHY_GEORGIA_PAGE.eyebrow,
      DEFAULT_WHY_GEORGIA_PAGE.title,
      DEFAULT_WHY_GEORGIA_PAGE.lead,
      ...WHY_GEORGIA_PLACES.flatMap((place) => [
        DEFAULT_WHY_GEORGIA_PAGE[`${place}Title`],
        DEFAULT_WHY_GEORGIA_PAGE[`${place}Body`],
        ...DEFAULT_WHY_GEORGIA_PAGE[`${place}Points`].flatMap((point) => [point.title, point.body]),
      ]),
    ];
    for (const field of localized) {
      for (const locale of locales) assert.ok(field[locale].trim(), `${locale}: ${field.en}`);
    }
  });

  it("states no figure: numbers wait for the client and their source", () => {
    assert.deepEqual(DEFAULT_WHY_GEORGIA_PAGE.facts, []);
    for (const text of defaultStrings()) assert.doesNotMatch(text, /\d/, text);
  });

  it("keeps the copy rules", () => {
    for (const text of defaultStrings()) {
      assert.doesNotMatch(text, /—/, `em dash: ${text}`);
      assert.doesNotMatch(text, /boutique|butik|бутик|ბუტიკ/i, text);
      // Not `\bлот`: without the u flag `\b` counts Cyrillic as non-word,
      // so that pattern could never match.
      assert.doesNotMatch(text, /ლოტ|(^|[^а-яё])лот/i, text);
    }
  });
});
