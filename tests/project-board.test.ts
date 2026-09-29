import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { plansFromBoard, projectWithBoard } from "@/lib/project-board";
import { blankProjectDoc, headlineOf, parseProjectDoc, toProject } from "@/lib/projects";
import { replaceAvailabilityUnit, sameUnit, type AvailabilityUnit } from "@/lib/availability";

const unit = (extra: Partial<AvailabilityUnit> = {}): AvailabilityUnit => ({
  block: "A", floor: 1, number: "101", plan: "Studio", areaSqm: 30.5,
  priceUsd: 50000, status: "available", views: [], ...extra,
});
describe("board-derived plans", () => {
  it("excludes reserved and sold apartments, and treats unknown prices separately", () => {
    const plans = plansFromBoard([], [unit(), unit({ number: "2", status: "reserved", priceUsd: 1, areaSqm: 20 }), unit({ number: "3", priceUsd: null, areaSqm: 28.2 })]);
    assert.deepEqual(headlineOf(plans), { priceUsd: 50000, minAreaSqm: 28.2 });
  });
  it("moves the headline after the cheapest apartment sells through the direct-edit function", () => {
    const first = unit();
    const rows = [first, unit({ number: "102", priceUsd: 70000, areaSqm: 40 })];
    const reordered = Object.fromEntries(Object.entries(first).reverse()) as AvailabilityUnit;
    assert.ok(sameUnit(first, reordered));
    const changed = replaceAvailabilityUnit(rows, reordered, { ...first, status: "sold" });
    assert.equal(changed.error, undefined);
    assert.deepEqual(headlineOf(plansFromBoard([], changed.units!)), { priceUsd: 70000, minAreaSqm: 40 });
  });
  it("keeps the stored id, picture and translations when renamed", () => {
    const [original] = plansFromBoard([], [unit()]);
    const stored = { ...original, name: { az: "", tr: "", en: "Sea studio", ka: "", ru: "" }, planImage: "drawing.jpg" };
    const [next] = plansFromBoard([stored], [unit({ priceUsd: 61000 })]);
    assert.equal(next.id, stored.id);
    assert.equal(next.planImage, "drawing.jpg");
    assert.equal(next.name.en, "Sea studio");
    assert.equal(next.priceFromUsd, 61000);
  });
  it("keeps generated ids stable across reordered apartments and groups", () => {
    const rows = [unit(), unit({ number: "2", plan: "Two bedrooms" })];
    const a = plansFromBoard([], rows), b = plansFromBoard([], [...rows].reverse());
    assert.equal(a[0].id, b[1].id);
    assert.notEqual(a[0].id, a[1].id);
  });
  it("never resurrects an old price when the whole board is unavailable", () => {
    const plans = plansFromBoard([], [unit({ status: "reserved" })]);
    assert.equal(plans[0].soldOut, true);
    assert.deepEqual(headlineOf(plans), { priceUsd: 0, minAreaSqm: 0 });
  });
  it("keeps zero-price board plans and fractional areas through the stored parser", () => {
    const doc = blankProjectDoc();
    doc.plans = plansFromBoard([], [unit({ priceUsd: null })]);
    const parsed = parseProjectDoc("example", doc);
    assert.equal(parsed.plans.length, 1);
    assert.equal(parsed.plans[0].areaSqm, 30.5);
    assert.equal(toProject(parsed).priceUsd, 0);
  });
  it("leaves projects without boards untouched", () => {
    const doc = blankProjectDoc();
    assert.equal(projectWithBoard(doc, null), doc);
  });
});
