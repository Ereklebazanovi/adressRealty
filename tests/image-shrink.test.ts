import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_EDGE,
  MAX_SOURCE_BYTES,
  SHRINK_STEPS,
  SHRINK_TARGET_BYTES,
  UPLOAD_LIMIT_BYTES,
  fitWithin,
  needsShrink,
  renamed,
} from "@/lib/image-shrink";
import { MAX_UPLOAD_BYTES } from "@/lib/cloudinary";

/*
 * The browser-side shrink (2026-09-29). The canvas work cannot run under
 * Node; what can is the arithmetic that decides whether a file is touched
 * and how far it is scaled - the part a wrong constant would break quietly.
 */

const MB = 1024 * 1024;

describe("which files are shrunk", () => {
  it("leaves a file that fits exactly as delivered", () => {
    assert.equal(needsShrink(9.9 * MB), false);
    assert.equal(needsShrink(UPLOAD_LIMIT_BYTES), false);
  });

  it("shrinks the renders the first delivery was full of", () => {
    // 15.7MB and 10.2MB PNGs, 10.6MB JPEG: all over Cloudinary's ceiling.
    for (const size of [15.7, 10.2, 10.6]) assert.equal(needsShrink(size * MB), true);
  });

  it("aims under the ceiling, and refuses only what a browser cannot decode", () => {
    assert.ok(SHRINK_TARGET_BYTES < UPLOAD_LIMIT_BYTES);
    assert.equal(UPLOAD_LIMIT_BYTES, 10 * MB);
    assert.equal(MAX_UPLOAD_BYTES, MAX_SOURCE_BYTES);
    assert.ok(MAX_SOURCE_BYTES > 16 * MB);
  });
});

describe("fitWithin", () => {
  it("scales the longer side to the edge and keeps the shape", () => {
    assert.deepEqual(fitWithin(5000, 2813, 3200), { width: 3200, height: 1800 });
    assert.deepEqual(fitWithin(2813, 5000, 3200), { width: 1800, height: 3200 });
  });

  it("never enlarges", () => {
    assert.deepEqual(fitWithin(1200, 800, 3200), { width: 1200, height: 800 });
  });

  it("never rounds a side down to nothing", () => {
    assert.deepEqual(fitWithin(10000, 1, 1600), { width: 1600, height: 1 });
  });
});

describe("the steps", () => {
  it("go gentlest first and never get larger or better", () => {
    assert.equal(SHRINK_STEPS[0].edge, MAX_EDGE);
    for (let index = 1; index < SHRINK_STEPS.length; index++) {
      const before = SHRINK_STEPS[index - 1];
      const step = SHRINK_STEPS[index];
      assert.ok(step.edge <= before.edge);
      assert.ok(step.edge < before.edge || step.quality < before.quality);
    }
  });
});

describe("renamed", () => {
  it("swaps the extension and keeps the rest of the name", () => {
    assert.equal(renamed("42 კვ.მ.png", "webp"), "42 კვ.მ.webp");
    assert.equal(renamed("cam_03_post-topaz-enhance-5000w.jpeg", "jpg"), "cam_03_post-topaz-enhance-5000w.jpg");
    assert.equal(renamed("render", "webp"), "render.webp");
    assert.equal(renamed(".hidden", "webp"), ".hidden.webp");
  });
});
