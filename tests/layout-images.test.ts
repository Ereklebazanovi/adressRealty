import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { areaFromFileName, layoutImageFor, layoutMatchFor, parseLayoutImages } from "@/lib/layout-images";
import type { AvailabilityUnit } from "@/lib/availability";
import type { LayoutImage } from "@/lib/data";

/*
 * The board used to show one picture per apartment type, so every one-bedroom
 * flat from 41 to 84 m² showed the same 52 m² render (the founders,
 * 2026-09-30). These pin how a drawing is chosen per apartment.
 */

const unit = (block: string, number: string, areaSqm: number): AvailabilityUnit => ({
  block, number, areaSqm, floor: 2, plan: "1 საძინებელი", priceUsd: 100000, status: "available", views: [],
});
const img = (image: string, areaSqm: number | null, block = "", number = ""): LayoutImage => ({ image: `https://x.test/${image}`, areaSqm, block, number });

describe("layoutImageFor", () => {
  const images = [
    img("render-52", 52),
    img("render-42", 42),
    img("da-41.6", 41.6, "D-A"),
    img("db-202", null, "D-B", "202, 302"),
    img("e-52.3", 52.3, "E"),
  ];

  it("prefers a drawing that names the apartment", () => {
    assert.equal(layoutImageFor(unit("D-B", "302", 35.5), images)?.image, "https://x.test/db-202");
  });

  it("takes the closest area within a square metre", () => {
    assert.equal(layoutImageFor(unit("C-A", "A101", 52.4), images)?.image, "https://x.test/render-52");
    assert.equal(layoutImageFor(unit("C-A", "A102", 41.8), images)?.image, "https://x.test/render-42");
  });

  it("prefers the building's own drawing to a general render", () => {
    assert.equal(layoutImageFor(unit("D-A", "113", 41.5), images)?.image, "https://x.test/da-41.6");
    assert.equal(layoutImageFor(unit("E-B", "B501", 52.2), images)?.image, "https://x.test/e-52.3");
  });

  it("never lends one building's drawing to another", () => {
    assert.equal(layoutImageFor(unit("C-B", "B101", 41.6), images)?.image, "https://x.test/render-42");
  });

  it("returns nothing when no area is close, so the board shows the type's example", () => {
    assert.equal(layoutImageFor(unit("C-A", "A117", 31), images), null);
    assert.equal(layoutImageFor(unit("C-A", "A117", 31), []), null);
  });
});

describe("layoutMatchFor", () => {
  const images = [
    img("render-46", 46),
    img("da-41.6", 41.6, "D-A"),
    img("db-202", null, "D-B", "202, 302"),
  ];
  const exact = (u: AvailabilityUnit) => layoutMatchFor(u, images)?.exact;

  it("calls a picture the apartment's own only when it names the apartment", () => {
    assert.equal(exact(unit("D-B", "302", 35.5)), true);
  });

  it("calls anything looser a similar-sized example", () => {
    // D-A's drawings print numbers the price list does not share: a 41.5 m²
    // flat matched to the 41.6 m² drawing may be a different position.
    assert.equal(exact(unit("D-A", "211", 41.5)), false);
    // Not even at the exact area: drawing 210 and the list's 212 are both
    // 40.9 m² and are different positions.
    assert.equal(exact(unit("D-A", "212", 41.6)), false);
    // The developer's "46 m²" render is labelled B109 inside: right size, no
    // more, even at the same area.
    assert.equal(exact(unit("C-A", "A412", 46)), false);
  });

  it("matches nothing when nothing fits", () => {
    assert.equal(layoutMatchFor(unit("C-A", "A117", 60), images), null);
  });
});

describe("areaFromFileName", () => {
  it("reads the area developers put in file names", () => {
    assert.equal(areaFromFileName("42 კვ.მ.png"), 42);
    assert.equal(areaFromFileName("91.9 კვ.მ.png"), 91.9);
    assert.equal(areaFromFileName("67,2.PNG"), 67.2);
    assert.equal(areaFromFileName("83.6 ერთ საძინებლიანი.PNG"), 83.6);
    assert.equal(areaFromFileName("95.5.png"), 95.5);
  });

  it("does not read an apartment number or a page number as an area", () => {
    assert.equal(areaFromFileName("507.JPG"), null);
    assert.equal(areaFromFileName("E BLOCK BINEBI_page-0001.jpg"), null);
    assert.equal(areaFromFileName("render.png"), null);
  });
});

describe("parseLayoutImages", () => {
  it("keeps valid rows and drops the rest", () => {
    const parsed = parseLayoutImages([
      { image: "https://x.test/a.png", areaSqm: 52.345, block: " D-A ", number: "" },
      { image: "http://insecure.test/a.png", areaSqm: 40 },
      { image: "https://x.test/b.png", areaSqm: "40" },
      "junk",
    ]);
    assert.deepEqual(parsed, [
      { image: "https://x.test/a.png", areaSqm: 52.35, block: "D-A", number: "" },
      { image: "https://x.test/b.png", areaSqm: null, block: "", number: "" },
    ]);
    assert.deepEqual(parseLayoutImages(undefined), []);
  });
});
