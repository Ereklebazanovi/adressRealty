import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/*
 * A public section needs a route, metadata, a sitemap entry and a menu row
 * (AGENTS.md, Routing). The first two fail loudly when missing; the sitemap
 * entry fails silently - the page works, it is just never discovered. So:
 * every page in the menu must be in the sitemap, in every language, each
 * entry carrying the complete alternate set.
 *
 * The sitemap reads the portfolio, so Firestore's REST answer is mocked with
 * an empty collection, and the config the reader needs is set before import.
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

type Entry = { url: string; alternates?: { languages?: Record<string, string> } };
let entries: Entry[];
let nav: { href: string }[];
let locales: readonly string[];
let site: { url: string };

before(async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ documents: [] }), { status: 200 })) as typeof fetch;
  try {
    const sitemap = (await import("@/app/sitemap")).default;
    entries = (await sitemap()) as Entry[];
  } finally {
    globalThis.fetch = realFetch;
  }
  ({ nav, site } = await import("@/lib/site"));
  ({ locales } = await import("@/lib/i18n"));
});

describe("sitemap", () => {
  it("a newly published public project reaches all five sitemap URLs on the next request", async () => {
    const fixture = JSON.parse(readFileSync(new URL("./fixtures/project-drafts/tbilisi-acres.json", import.meta.url), "utf8"));
    const original = globalThis.fetch, calls: RequestInit[] = [];
    let published = false;
    globalThis.fetch = (async (_url, init) => {
      calls.push(init ?? {});
      if (init?.method === "POST") {
        const query = JSON.parse(String(init.body)).structuredQuery;
        assert.equal(query.where.fieldFilter.value.stringValue, "public");
        return Response.json(published ? [{ document: { ...fixture.projects, name: "projects/test/databases/(default)/documents/projects/cinema-city" } }] : []);
      }
      return Response.json({}, { status: 404 });
    }) as typeof fetch;
    try {
      const sitemap = (await import("@/app/sitemap")).default;
      assert.ok((await sitemap()).every(e => !e.url.endsWith("/projects/cinema-city")));
      published = true;
      const updated = await sitemap(), found = updated.filter(e => e.url.endsWith("/projects/cinema-city"));
      assert.equal(found.length, 5);
      assert.ok(found.every(e => Object.keys(e.alternates?.languages ?? {}).length === 6));
      assert.ok(calls.filter(call => call.method === "POST").every(call => call.cache === "no-store"));
      published = false;
      assert.ok((await sitemap()).every(e => !e.url.endsWith("/projects/cinema-city")));
    } finally { globalThis.fetch = original; }
  });
  it("lists every menu page in every language", () => {
    const urls = new Set(entries.map((entry) => entry.url));
    for (const item of nav) {
      for (const locale of locales) {
        const url = `${site.url}/${locale}${item.href}`;
        assert.ok(urls.has(url), `${url} should be in the sitemap`);
      }
    }
  });

  it("lists the About page", () => {
    assert.ok(entries.some((entry) => entry.url === `${site.url}/ka/about`));
  });

  it("does not index the social-bio hub", () => {
    assert.ok(entries.every((entry) => !/\/(?:az|tr|en|ka|ru)\/links$/.test(entry.url)));
  });

  it("gives every entry all five languages plus x-default", () => {
    for (const entry of entries) {
      const languages = entry.alternates?.languages ?? {};
      assert.equal(Object.keys(languages).length, locales.length + 1, entry.url);
      assert.ok(languages["x-default"]?.startsWith(`${site.url}/en`), entry.url);
    }
  });
});
