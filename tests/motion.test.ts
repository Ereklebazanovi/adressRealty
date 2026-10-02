import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blankProjectDoc, docFromProject, parseLocalized, parseMotion, parseProjectDoc, toProject } from "@/lib/projects";
import { dict } from "@/lib/dictionary";
import { locales, pick } from "@/lib/i18n";

/* Static sources must never become an escape hatch for remote/VIP media.
 * The round trip protects films when an unrelated project field is saved. */
const clip = { src: "/projects/example/loop-v1.mp4", srcSmall: "/projects/example/loop-small-v1.mp4", poster: "/projects/example/loop-poster-v1.jpg" };
const film = { ...clip, title: parseLocalized({ ka: "Film", en: "Film" }), durationSec: 161 };
const motion = { loop: clip, films: [film] };

describe("project motion", () => {
  it("survives parsing and the project round trip", () => {
    const doc = parseProjectDoc("example", { ...blankProjectDoc(), motion });
    const project = toProject(doc);
    assert.deepEqual(project.motion, motion);
    assert.deepEqual(docFromProject(project, 10).motion, motion);
  });
  it("keeps old projects still and ignores retired videoId", () => {
    assert.equal(blankProjectDoc().motion, null);
    const doc = parseProjectDoc("example", { videoId: "dQw4w9WgXcQ" });
    assert.equal(doc.motion, null);
    assert.equal("videoId" in doc, false);
    assert.equal("motion" in toProject(doc), false);
  });
  it("drops each bad film independently and repairs optional values", () => {
    const parsed = parseMotion({ loop: clip, films: [null, { ...film, src: "https://example.com/a.mp4" }, { ...film, title: {} }, { ...film, srcSmall: "bad", durationSec: -5 }] });
    assert.deepEqual(parsed, { loop: clip, films: [{ ...film, srcSmall: clip.src, durationSec: 0 }] });
    assert.equal(parseMotion({ loop: "bad", films: [] }), null);
    for (const value of [null, undefined, [], "bad", 8]) assert.equal(parseMotion(value), null);
  });
  it("accepts only our static mp4 and jpg paths", () => {
    for (const src of ["https://example.com/a.mp4", "//example.com/a.mp4", "/api/vip-media/a.mp4", "/projects/example/../a.mp4", "/projects/example/%2e%2e.mp4", "/projects/example/a.mp4?key=1", "/projects/example/a.webm", "/projects/example/a.mp4#x", "/projects/example/a\\b.mp4"]) {
      assert.equal(parseMotion({ loop: { ...clip, src }, films: [] }), null, src);
    }
    assert.equal(parseMotion({ loop: { ...clip, poster: "/projects/example/poster.png" } }), null);
  });
  it("never carries static motion into a VIP project", () => {
    const doc = parseProjectDoc("example", { ...blankProjectDoc(), visibility: "vip", motion });
    assert.equal(doc.motion, null);
    assert.equal(toProject({ ...doc, motion }).motion, undefined);
    assert.equal(docFromProject({ ...toProject(doc), motion }, 0).motion, null);
    assert.equal(parseProjectDoc("example", { visibility: "unknown", motion }).motion, null);
  });
  it("ships valid motion and film names in all five languages", () => {
    const prepared = JSON.parse(readFileSync(new URL("../docs/handoff/tbilisi-boulevard-motion.json", import.meta.url), "utf8"));
    const parsed = parseMotion(prepared);
    assert.deepEqual(parsed, prepared);
    assert.equal(parsed!.films.length, 2);
    for (const copy of [dict.detail.filmsHeading, dict.detail.filmPlay, ...parsed!.films.map((film) => film.title)]) {
      assert.deepEqual(Object.keys(copy).sort(), [...locales].sort());
      for (const locale of locales) {
        const text = pick(copy, locale);
        assert.ok(text);
        assert.doesNotMatch(text, /—|boutique|butik|бутик|ბუტიკ|ლოტი|\bлот\b|Address Realty/i);
      }
    }
  });
});
