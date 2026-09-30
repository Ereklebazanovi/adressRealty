import { afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Project } from "@/lib/data";

/*
 * The VIP photograph gateway (2026-09-29). A VIP project's pictures are
 * uploaded as Cloudinary `authenticated` assets, and the browser only ever
 * sees `/api/vip-media/...`, which re-checks the personal link on every
 * request. These tests pin the two halves that make that hold: every source
 * URL is rewritten before a page is rendered, and the server signs nothing
 * but an authenticated asset in the agency's own cloud.
 */

const CLOUD = "adress-test";
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = CLOUD;
const SECRETS = { key: "123456789012345", secret: "not-a-real-api-secret" };

type Media = typeof import("@/lib/vip-media");
type Cloudinary = typeof import("@/lib/cloudinary");
let media: Media;
let cloudinary: Cloudinary;

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
});

before(async () => {
  media = await import("@/lib/vip-media");
  cloudinary = await import("@/lib/cloudinary");
});

function withSecrets() {
  process.env.CLOUDINARY_API_KEY = SECRETS.key;
  process.env.CLOUDINARY_API_SECRET = SECRETS.secret;
}

const authenticated = (path: string) =>
  `https://res.cloudinary.com/${CLOUD}/image/authenticated/v1759100000/${path}`;

function project(visibility: "public" | "vip"): Project {
  return {
    slug: "lake-house",
    visibility,
    image: authenticated("address-realty/projects/cover.jpg"),
    gallery: [
      { src: authenticated("address-realty/projects/one.jpg"), kind: "exterior" },
      { src: authenticated("address-realty/projects/two.jpg"), kind: "interior" },
    ],
    plans: [
      { planImage: authenticated("address-realty/projects/plan.png") },
      { planImage: "" },
    ],
  } as unknown as Project;
}

describe("protectVipProject", () => {
  it("leaves a public project exactly as it was", () => {
    const open = project("public");
    assert.equal(media.protectVipProject(open, "s", "abc"), open);
  });

  it("rewrites every VIP picture to the gateway, and leaves no source URL behind", () => {
    const shown = media.protectVipProject(project("vip"), "vip", "token-1");
    assert.equal(shown.image, "/api/vip-media/vip/token-1/lake-house/cover");
    assert.deepEqual(
      shown.gallery.map((entry) => entry.src),
      [
        "/api/vip-media/vip/token-1/lake-house/gallery-0",
        "/api/vip-media/vip/token-1/lake-house/gallery-1",
      ],
    );
    assert.equal(shown.plans[0].planImage, "/api/vip-media/vip/token-1/lake-house/plan-0");
    // No plan image stays no plan image, not a gateway path that 404s.
    assert.equal(shown.plans[1].planImage, "");
    assert.ok(!JSON.stringify(shown).includes("res.cloudinary.com"));
  });

  it("rewrites per-apartment drawings too, and resolves their slots", () => {
    const vip = { ...project("vip"), layoutImages: [{ image: authenticated("address-realty/projects/78.png"), areaSqm: 78.1, block: "D-A", number: "" }] } as Project;
    const shown = media.protectVipProject(vip, "s", "abc");
    assert.equal(shown.layoutImages?.[0].image, "/api/vip-media/s/abc/lake-house/layout-0");
    assert.equal(shown.layoutImages?.[0].areaSqm, 78.1);
    assert.equal(media.vipSourceOf(vip, "layout-0"), vip.layoutImages![0].image);
    assert.equal(media.vipSourceOf(vip, "layout-1"), null);
  });

  it("encodes the link and the slug into the path", () => {
    assert.equal(
      media.vipMediaPath("s", "a/b?c", "x y", "cover"),
      "/api/vip-media/s/a%2Fb%3Fc/x%20y/cover",
    );
  });
});

describe("vipSourceOf", () => {
  const vip = project("vip");

  it("resolves the three kinds of slot from the stored project", () => {
    assert.equal(media.vipSourceOf(vip, "cover"), vip.image);
    assert.equal(media.vipSourceOf(vip, "gallery-1"), vip.gallery[1].src);
    assert.equal(media.vipSourceOf(vip, "plan-0"), vip.plans[0].planImage);
  });

  it("answers null for anything else", () => {
    for (const slot of ["gallery-2", "plan-9", "gallery-01x", "plan-100", "../cover", "cover.jpg", ""]) {
      assert.ok(!media.vipSourceOf(vip, slot), slot);
    }
  });
});

describe("signedVipSource", () => {
  it("signs an authenticated asset in the agency's cloud", () => {
    withSecrets();
    const signed = media.signedVipSource(authenticated("address-realty/projects/cover.jpg"));
    assert.ok(signed);
    assert.match(
      signed,
      new RegExp(`^https://res\\.cloudinary\\.com/${CLOUD}/image/authenticated/s--[^/]+--/v1759100000/address-realty/projects/cover\\.jpg$`),
    );
    assert.ok(!signed.includes(SECRETS.secret));
    assert.ok(!signed.includes(SECRETS.key));
  });

  it("signs nothing without the server's secrets", () => {
    assert.equal(media.signedVipSource(authenticated("address-realty/projects/cover.jpg")), null);
  });

  it("refuses every URL that is not exactly that", () => {
    withSecrets();
    for (const url of [
      // A public upload: signing it would hand out nothing, and it means the
      // photo was never protected - the editor refuses to save one on VIP.
      `https://res.cloudinary.com/${CLOUD}/image/upload/v1/address-realty/projects/cover.jpg`,
      // Someone else's cloud, on our signature.
      "https://res.cloudinary.com/elsewhere/image/authenticated/v1/cover.jpg",
      "http://res.cloudinary.com/" + CLOUD + "/image/authenticated/v1/cover.jpg",
      authenticated("cover.jpg") + "?x=1",
      authenticated("cover.jpg") + "#frag",
      authenticated("../../upload/cover.jpg"),
      authenticated("no-extension"),
      "https://evil.test/" + CLOUD + "/image/authenticated/v1/cover.jpg",
      "not a url",
    ]) {
      assert.equal(media.signedVipSource(url), null, url);
    }
  });
});

describe("fetchVipSource", () => {
  it("fetches nothing from a host it does not know", async () => {
    withSecrets();
    let fetched = false;
    globalThis.fetch = (async () => {
      fetched = true;
      return new Response("x");
    }) as typeof fetch;
    assert.equal(await media.fetchVipSource("https://169.254.169.254/latest/meta-data"), null);
    assert.equal(await media.fetchVipSource("https://example.test/photo.jpg"), null);
    assert.equal(fetched, false);
  });

  it("fetches the signed URL, not the stored one", async () => {
    withSecrets();
    const seen: string[] = [];
    globalThis.fetch = (async (url: string | URL | Request) => {
      seen.push(String(url));
      return new Response("bytes");
    }) as typeof fetch;
    const stored = authenticated("address-realty/projects/cover.jpg");
    assert.ok(await media.fetchVipSource(stored));
    assert.equal(seen.length, 1);
    assert.notEqual(seen[0], stored);
    assert.match(seen[0], /\/image\/authenticated\/s--/);
  });
});

describe("the editor's photo checks", () => {
  const open = {
    image: `https://res.cloudinary.com/${CLOUD}/image/upload/v1/a.jpg`,
    gallery: [{ src: "https://images.unsplash.com/photo-1" }],
    plans: [{ planImage: "" }],
  };
  const closed = {
    image: authenticated("a.jpg"),
    gallery: [{ src: authenticated("b.jpg") }],
    plans: [{ planImage: authenticated("c.png") }, { planImage: "" }],
  };

  it("accepts a VIP project only when every picture is authenticated", () => {
    assert.equal(cloudinary.vipPhotosAreProtected(closed), true);
    assert.equal(cloudinary.vipPhotosAreProtected(open), false);
    assert.equal(
      cloudinary.vipPhotosAreProtected({ ...closed, gallery: [...closed.gallery, { src: open.image }] }),
      false,
    );
  });

  it("accepts a public project only when no picture is authenticated", () => {
    assert.equal(cloudinary.publicPhotosAreOpen(open), true);
    assert.equal(cloudinary.publicPhotosAreOpen(closed), false);
  });
});
