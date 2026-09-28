import { afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";

/*
 * `readProjects` is the one gate between a VIP project and every public list
 * on the site - catalogue, home page, location filter, sitemap. These tests
 * drive the real function against a mocked Firestore REST answer.
 *
 * The config module reads the environment when it is first imported, so the
 * keys are set before the import, not at the top of the file.
 */
for (const key of [
  "API_KEY",
  "AUTH_DOMAIN",
  "PROJECT_ID",
  "STORAGE_BUCKET",
  "MESSAGING_SENDER_ID",
  "APP_ID",
]) {
  process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "test";
}

type Reader = typeof import("@/lib/firebase/projects-read");
let read: Reader;

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

before(async () => {
  read = await import("@/lib/firebase/projects-read");
});

/* Firestore's REST value wrappers. */
const s = (value: string) => ({ stringValue: value });
const n = (value: number) => ({ integerValue: String(value) });
const map = (fields: Record<string, unknown>) => ({ mapValue: { fields } });
const list = (values: unknown[]) => ({ arrayValue: { values } });

/** A complete, publishable project document, plus whatever `extra` sets. */
function doc(slug: string, extra: Record<string, unknown> = {}) {
  return {
    name: `projects/${slug}`,
    fields: {
      name: s(slug),
      developer: s("Developer"),
      status: s("construction"),
      image: s("https://example.test/photo.jpg"),
      location: map({ ka: s("თბილისი"), en: s("Tbilisi") }),
      plans: list([
        map({
          id: s("abcdefgh"),
          name: map({ ka: s("სტუდიო") }),
          areaSqm: n(40),
          priceFromUsd: n(90_000),
        }),
      ]),
      ...extra,
    },
  };
}

function answer(documents: unknown[], status = 200) {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ documents }), { status })) as typeof fetch;
}

const PORTFOLIO = [
  doc("legacy"),
  doc("open", { visibility: s("public") }),
  doc("closed", { visibility: s("vip") }),
  // Unfinished: no plans. Never listed, VIP or not.
  doc("draft", { visibility: s("vip"), plans: list([]) }),
];

const slugs = (projects: { slug: string }[]) => projects.map((p) => p.slug).sort();

describe("readProjects and VIP", () => {
  it("leaves VIP out by default", async () => {
    answer(PORTFOLIO);
    assert.deepEqual(slugs(await read.readProjects()), ["legacy", "open"]);
  });

  it("includes VIP only when asked", async () => {
    answer(PORTFOLIO);
    assert.deepEqual(slugs(await read.readProjects({ includeVip: true })), [
      "closed",
      "legacy",
      "open",
    ]);
  });

  it("finds a VIP project by slug only when asked", async () => {
    answer(PORTFOLIO);
    assert.equal(await read.readProjectBySlug("closed"), null);
    answer(PORTFOLIO);
    const found = await read.readProjectBySlug("closed", { includeVip: true });
    assert.equal(found?.visibility, "vip");
  });

  it("never lists an unfinished project, even with VIP included", async () => {
    answer(PORTFOLIO);
    const all = await read.readProjects({ includeVip: true });
    assert.ok(!all.some((project) => project.slug === "draft"));
  });

  it("falls back to the repo's public projects when the read fails", async () => {
    answer([], 500);
    const fallback = await read.readProjects();
    assert.ok(fallback.length > 0);
    assert.ok(fallback.every((project) => (project.visibility ?? "public") === "public"));
    assert.ok(!fallback.some((project) => project.slug === "lisi-lake-villas"));
    answer([], 500);
    const withVip = await read.readProjects({ includeVip: true });
    assert.ok(withVip.some((project) => project.slug === "lisi-lake-villas"));
  });
});
