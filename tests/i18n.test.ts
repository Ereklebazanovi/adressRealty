import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import {
  defaultLocale,
  hreflangAlternates,
  localeFromPath,
  locales,
  sourceLocale,
} from "@/lib/i18n";

const BASE = "https://adressrealty.com";

/** Where the proxy sends a request, or null when it lets it through. */
const redirectOf = (path: string) =>
  proxy(new NextRequest(`${BASE}${path}`))?.headers.get("location") ?? null;

describe("default locale", () => {
  it("is English, and the source language is still Georgian", () => {
    // The client's decision of 2026-09-26. The two constants answer different
    // questions; moving one must never move the other.
    assert.equal(defaultLocale, "en");
    assert.equal(sourceLocale, "ka");
  });

  it("points x-default at English on every page", () => {
    assert.equal(hreflangAlternates(BASE)["x-default"], `${BASE}/en`);
    assert.equal(
      hreflangAlternates(BASE, "projects/next-address-batumi")["x-default"],
      `${BASE}/en/projects/next-address-batumi`,
    );
  });

  it("still lists all five languages beside x-default", () => {
    const alternates = hreflangAlternates(BASE, "tour");
    for (const locale of locales) {
      assert.equal(alternates[locale], `${BASE}/${locale}/tour`);
    }
    assert.equal(Object.keys(alternates).length, locales.length + 1);
  });

  it("reads a path with no language as English", () => {
    assert.equal(localeFromPath("/no-such-page"), "en");
    assert.equal(localeFromPath(null), "en");
    assert.equal(localeFromPath("/az/projects/x"), "az");
  });
});

describe("proxy", () => {
  it("sends a path with no language to English", () => {
    assert.equal(redirectOf("/"), `${BASE}/en`);
    assert.equal(redirectOf("/projects"), `${BASE}/en/projects`);
  });

  it("keeps the query string, which carries the campaign's utm tags", () => {
    assert.equal(
      redirectOf("/projects?utm_source=meta&location=batumi"),
      `${BASE}/en/projects?utm_source=meta&location=batumi`,
    );
  });

  it("leaves every existing language link alone, Azerbaijani included", () => {
    for (const locale of locales) {
      assert.equal(redirectOf(`/${locale}`), null);
      assert.equal(redirectOf(`/${locale}/projects`), null);
    }
  });
});
