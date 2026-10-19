import test from "node:test";
import assert from "node:assert/strict";
import { isAreaMapQuery, projectMapLocation } from "../lib/project-map";
import { createProjectDraft, setProjectFacts } from "../lib/project-draft";
import { reviewOf } from "../lib/assistant-review";

// NEXT Oriental's real regression without credentials, inference or writers.
const project = {
  location: { ka: "თბილისი", en: "Tbilisi", ru: "Тбилиси", tr: "Tiflis", az: "Tbilisi" },
  district: { ka: "ორთაჭალა", en: "Ortachala", ru: "Ортачала", tr: "Ortaçala", az: "Ortaçala" },
};
test("district-only pins stay approximate in every language, order and separator", () => {
  for (const mapQuery of ["Ortachala, Tbilisi, Georgia", "თბილისი - ორთაჭალა, საქართველო", "Грузия, Тбилиси, Ортачала", "Ortaçala, Tiflis, Gürcistan", "Ortaçala, Tbilisi, Gürcüstan", "Tbilisi", "Georgia", "", "  "]) {
    assert.equal(projectMapLocation({ ...project, mapQuery }).pinned, false, mapQuery);
  }
  assert.deepEqual(projectMapLocation(project), { query: "Ortachala, Tbilisi, Georgia", pinned: false });
});
test("addresses, coordinates, Plus Codes and established place queries keep their exact search", () => {
  for (const mapQuery of ["8 Vakhtang Gorgasali Street, Tbilisi, Georgia", "164 David Aghmashenebeli Avenue, Tbilisi", "41.68161, 44.82586", "MRJF+J8 Tbilisi, Georgia", "Tbilisi Acres, Tbilisi, Georgia", "ორთაჭალა, გორგასლის 8, თბილისი"]) {
    assert.equal(isAreaMapQuery(mapQuery, project), false, mapQuery);
    assert.deepEqual(projectMapLocation({ ...project, mapQuery }), { query: mapQuery, pinned: true });
  }
  // A district can itself be a street; its number must remain significant.
  const avenue = { ...project, district: { ...project.district, en: "David Aghmashenebeli Avenue" } };
  assert.equal(isAreaMapQuery("164 David Aghmashenebeli Avenue, Tbilisi", avenue), false);
});
test("the assistant refuses a broad map proposal atomically and accepts a sourced correction", () => {
  const draft = createProjectDraft({ id: "map-test", ownerUid: "office", slug: "next-oriental", now: "2026-10-19T10:00:00Z" });
  const refused = setProjectFacts(draft, { ...project, name: "NEXT Oriental", mapQuery: "Ortachala, Tbilisi, Georgia" });
  assert.equal(refused.result.ok, false);
  assert.equal(refused.draft, draft);
  assert.match(refused.result.refused.join(" "), /district\/city\/country/);
  const accepted = setProjectFacts(draft, { ...project, name: "NEXT Oriental", mapQuery: "8 Vakhtang Gorgasali Street, Tbilisi, Georgia" });
  assert.equal(accepted.result.ok, true);
  assert.equal(reviewOf(accepted.draft).fields.find(f => f.field === "mapQuery")?.value, accepted.draft.project.mapQuery);
  const approximate = setProjectFacts(draft, { ...project, mapQuery: "" });
  assert.equal(approximate.result.ok, true);
  assert.match(reviewOf(approximate.draft).fields.find(f => f.field === "mapQuery")!.value, /მიახლოებული/);
});
test("an unrelated edit preserves the existing pin and a missing pin adds no publication blocker", () => {
  const draft = createProjectDraft({ id: "map-test", ownerUid: "office", slug: "next-oriental", now: "2026-10-19T10:00:00Z" });
  draft.project = { ...draft.project, ...project, mapQuery: "Ortachala, Tbilisi, Georgia" };
  const changed = setProjectFacts(draft, { floors: 25 });
  assert.equal(changed.result.ok, true);
  assert.equal(changed.draft.project.mapQuery, draft.project.mapQuery);
  assert.equal(projectMapLocation(changed.draft.project).pinned, false);
  assert.ok(reviewOf(changed.draft).missing.every(f => !/რუკა|მისამართი/.test(f.label)));
});
