import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { developersOf } from "@/lib/developers";

const of = (...names: string[]) => developersOf(names.map((developer) => ({ developer })));

describe("developersOf", () => {
  it("names each developer once, in portfolio order", () => {
    assert.deepEqual(of("Orbi Group", "Archi", "Orbi Group", "M2"), ["Orbi Group", "Archi", "M2"]);
  });

  it("treats case and spacing as the same company, first spelling wins", () => {
    assert.deepEqual(of("Orbi Group", "ORBI  GROUP", " orbi group "), ["Orbi Group"]);
  });

  it("skips a project with no developer typed", () => {
    assert.deepEqual(of("", "  ", "Archi"), ["Archi"]);
  });

  it("names nobody for an empty portfolio", () => {
    assert.deepEqual(of(), []);
  });
});
