import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blankProjectDoc, docFromProject, parseParking, parseProjectDoc, toProject } from "@/lib/projects";

/*
 * Parking (Tbilisi Boulevard, 2026-10-01: $22,000 for every space). Three
 * figures, each read on its own, and no section at all when none is stated.
 */

describe("parseParking", () => {
  it("keeps the three figures", () => {
    assert.deepEqual(parseParking({ spaces: 207, areaSqm: 12.5, priceUsd: 22000 }), {
      spaces: 207,
      areaSqm: 12.5,
      priceUsd: 22000,
    });
  });

  it("preserves Oriental's hundredths through parsing and the public project round trip", () => {
    const parking = { spaces: 60, areaSqm: 13.75, priceUsd: 20000 };
    const project = toProject(parseProjectDoc("oriental", { ...blankProjectDoc(), parking }));
    assert.deepEqual(project.parking, parking);
    assert.deepEqual(docFromProject(project, 0).parking, parking);
  });

  it("drops a bad figure without losing the others", () => {
    assert.deepEqual(parseParking({ spaces: "207", areaSqm: -3, priceUsd: "a lot" }), {
      spaces: 207,
      areaSqm: 0,
      priceUsd: 0,
    });
  });

  it("is no parking when nothing is stated", () => {
    assert.equal(parseParking(undefined), null);
    assert.equal(parseParking({}), null);
    assert.equal(parseParking({ spaces: 0, areaSqm: 0, priceUsd: 0 }), null);
    assert.equal(parseParking("207"), null);
  });
});

describe("parking through the project", () => {
  it("reaches the site's project, and survives the round trip", () => {
    const doc = { ...blankProjectDoc(), slug: "x", parking: { spaces: 207, areaSqm: 12.5, priceUsd: 22000 } };
    const project = toProject(parseProjectDoc("x", doc));
    assert.deepEqual(project.parking, { spaces: 207, areaSqm: 12.5, priceUsd: 22000 });
    assert.deepEqual(docFromProject(project, 0).parking, project.parking);
  });

  it("leaves a project without parking without the key", () => {
    const project = toProject(parseProjectDoc("x", blankProjectDoc()));
    assert.equal("parking" in project, false);
  });
});
