import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blankProjectDoc, docFromProject, parseProjectDoc, toProject } from "@/lib/projects";
import { projects as repoProjects } from "@/lib/demo-projects";

const visibilityOf = (value: unknown) =>
  parseProjectDoc("x", { visibility: value }).visibility;

describe("project visibility", () => {
  it("reads a project stored before the field existed as public", () => {
    assert.equal(parseProjectDoc("x", {}).visibility, "public");
    assert.equal(visibilityOf(null), "public");
    assert.equal(visibilityOf("public"), "public");
  });

  it("reads vip as vip", () => {
    assert.equal(visibilityOf("vip"), "vip");
  });

  it("fails closed on anything it does not recognise", () => {
    // A typo in the console, or a tier added by a newer deploy, must hide a
    // project rather than list a closed one for everybody.
    for (const value of ["private", "VIP", "", 1, true, {}]) {
      assert.equal(visibilityOf(value), "vip", JSON.stringify(value));
    }
  });

  it("survives the trip to the rendered shape and back", () => {
    const doc = { ...blankProjectDoc(), slug: "a", visibility: "vip" as const };
    assert.equal(toProject(doc).visibility, "vip");
    assert.equal(blankProjectDoc().visibility, "public");
    // The old public rows still default to public; the Lisi fallback is VIP.
    assert.equal(docFromProject(repoProjects[0], 10).visibility, "public");
    assert.equal(docFromProject(repoProjects.at(-1)!, 60).visibility, "vip");
  });
});
