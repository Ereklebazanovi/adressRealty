import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { shareMetadata } from "@/lib/site";

/*
 * What a WhatsApp or Facebook preview of each page is built from. Measured
 * 2026-09-27: three landing pages shared with no picture and every page but
 * the home page without og:type, og:locale and og:site_name, because each
 * wrote an `openGraph` of its own and metadata merges shallowly.
 */

const URL_ = "https://adressrealty.com/ka/tour";

describe("shareMetadata", () => {
  const { openGraph, twitter } = shareMetadata("ka", {
    title: "VIP ტური",
    description: "d",
    url: URL_,
  });
  const og = openGraph as Record<string, unknown>;
  const x = twitter as Record<string, unknown>;

  it("carries everything the layout's own object did", () => {
    assert.equal(og.type, "website");
    assert.equal(og.locale, "ka");
    assert.equal(og.siteName, "Address Realty");
    assert.equal(og.url, URL_);
    assert.equal(og.description, "d");
  });

  it("puts the brand on the title, for the preview and for X", () => {
    assert.equal(og.title, "VIP ტური · Address Realty");
    assert.equal(x.title, "VIP ტური · Address Realty");
    assert.equal(x.card, "summary_large_image");
  });

  it("gives a page without its own card the language's card, at its real size", () => {
    const [image] = og.images as { url: string; width: number; height: number }[];
    assert.equal(image.url, "/ka/opengraph-image");
    assert.equal(image.width, 1200);
    assert.equal(image.height, 630);
    assert.deepEqual(x.images, og.images);
  });

  it("passes no image at all for a page with its own card", () => {
    // An explicit array beats a route's own `opengraph-image.tsx`.
    const own = shareMetadata("en", { title: "t", description: "d", url: URL_, image: "own" });
    assert.ok(!("images" in (own.openGraph as object)));
    assert.ok(!("images" in (own.twitter as object)));
  });
});

/** Every page and layout under `app/`, as paths relative to the repo. */
function routeFiles(dir: string, root: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(path, root);
    return /^(page|layout)\.tsx$/.test(entry.name) ? [relative(root, path)] : [];
  });
}

describe("no page writes its share tags by hand", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  // The one place the full object is written out: the base every page
  // inherits from. The panel is noindex and never shared.
  const exempt = new Set([join("app", "[locale]", "layout.tsx")]);

  it("uses shareMetadata instead of an openGraph or twitter object", () => {
    const offenders = routeFiles(join(root, "app"), root)
      .filter((file) => !exempt.has(file) && !file.startsWith(join("app", "admin")))
      .filter((file) => {
        const code = readFileSync(join(root, file), "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\/\/.*$/gm, "");
        return /\b(openGraph|twitter)\s*:/.test(code);
      });
    assert.deepEqual(offenders, []);
  });
});
