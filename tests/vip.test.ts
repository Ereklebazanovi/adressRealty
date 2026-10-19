import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Project } from "@/lib/data";
import { projects as repoProjects } from "@/lib/demo-projects";
import { dict } from "@/lib/dictionary";
import { FILE_IDS, MAX_FILE_BYTES, pdfProblem } from "@/lib/files";
import { locales, type Localized } from "@/lib/i18n";
import { DEFAULT_VIP_PAGE, PAGE_IDS, PAGE_LIMITS, parseVipPage } from "@/lib/pages";
import {
  parseVipAccess,
  priceBandOf,
  vipSummaryOf,
  vipTeasersOf,
} from "@/lib/vip";
import { VIP_COVER_KEY_PATTERN, vipCoverKey } from "@/lib/vip-key";

/** A controlled portfolio with exactly two VIP rows, independent of demo flags. */
const [first, second, third, ...rest] = repoProjects;
const PORTFOLIO: Project[] = [
  { ...first, visibility: "vip" },
  { ...second, visibility: "public" },
  { ...third, visibility: "vip" },
  ...rest.map((project) => ({ ...project, visibility: "public" as const })),
];

describe("VIP teasers: only what a blurred card may say", () => {
  const teasers = vipTeasersOf(PORTFOLIO, "en", vipCoverKey);

  it("covers the VIP projects and nothing else", () => {
    assert.equal(teasers.length, 2);
  });

  it("holds exactly the agreed fields", () => {
    for (const teaser of teasers) {
      assert.deepEqual(Object.keys(teaser).sort(), [
        "district",
        "handover",
        "key",
        "location",
        "priceBand",
        "status",
      ]);
    }
  });

  it("carries no name, developer, slug, exact price or photograph anywhere", () => {
    // The serialised form is what reaches the browser, so that is what is
    // searched - a value nested somewhere unexpected would show up here.
    const wire = JSON.stringify(teasers);
    for (const project of [first, third]) {
      assert.ok(!wire.includes(project.name), `name of ${project.slug}`);
      assert.ok(!wire.includes(project.developer), `developer of ${project.slug}`);
      assert.ok(!wire.includes(project.slug), `slug of ${project.slug}`);
      assert.ok(!wire.includes(project.image), `photo of ${project.slug}`);
      assert.ok(!wire.includes(String(project.priceUsd)), `price of ${project.slug}`);
    }
  });

  it("speaks one language, not five", () => {
    assert.equal(teasers[0].location, first.location.en);
    assert.equal(typeof teasers[0].district, "string");
  });
});

describe("priceBandOf", () => {
  it("uses the call-back form's five bands, lower bound inclusive", () => {
    assert.equal(priceBandOf(99_999), "under_100k");
    assert.equal(priceBandOf(100_000), "100k_250k");
    assert.equal(priceBandOf(250_000), "250k_1m");
    assert.equal(priceBandOf(999_999), "250k_1m");
    assert.equal(priceBandOf(1_000_000), "1m_5m");
    assert.equal(priceBandOf(5_000_000), "over_5m");
  });
});

describe("vipSummaryOf", () => {
  it("counts the VIP projects and names each place once", () => {
    const summary = vipSummaryOf(
      [...PORTFOLIO, { ...first, slug: "twin", visibility: "vip" }],
      "en",
    );
    assert.equal(summary.count, 3);
    assert.equal(new Set(summary.locations).size, summary.locations.length);
  });
});

describe("vipCoverKey", () => {
  it("is stable, short and opaque", () => {
    const key = vipCoverKey("next-address-batumi", "photo-a");
    assert.ok(key);
    assert.match(key, VIP_COVER_KEY_PATTERN);
    assert.equal(vipCoverKey("next-address-batumi", "photo-a"), key);
    assert.notEqual(vipCoverKey("vake-signature", "photo-a"), key);
    assert.notEqual(vipCoverKey("next-address-batumi", "photo-b"), key);
    assert.ok(!key.includes("batumi"));
  });

  it("depends on the server secret when there is one", () => {
    const before = process.env.UNSUBSCRIBE_SECRET;
    process.env.UNSUBSCRIBE_SECRET = "";
    const plain = vipCoverKey("x", "photo-a");
    process.env.UNSUBSCRIBE_SECRET = "a-long-enough-test-secret-value";
    const keyed = vipCoverKey("x", "photo-a");
    if (before === undefined) delete process.env.UNSUBSCRIBE_SECRET;
    else process.env.UNSUBSCRIBE_SECRET = before;
    assert.notEqual(plain, keyed);
  });

  it("fails closed in production with no strong secret", () => {
    const mutableEnv = process.env as Record<string, string | undefined>;
    const oldMode = process.env.NODE_ENV;
    const oldSecret = process.env.UNSUBSCRIBE_SECRET;
    const oldLog = console.error;
    const errors: unknown[][] = [];
    try {
      mutableEnv.NODE_ENV = "production";
      console.error = (...args) => { errors.push(args); };
      for (const secret of ["", "short"]) {
        process.env.UNSUBSCRIBE_SECRET = secret;
        assert.equal(vipCoverKey("lisi-lake-villas", "photo-a"), null);
      }
      assert.equal(errors.length, 1);
      assert.match(String(errors[0][0]), /VIP photos are disabled/);
      const teasers = vipTeasersOf(PORTFOLIO, "en", () => null);
      assert.ok(teasers.every((teaser) => teaser.key === null));
    } finally {
      console.error = oldLog;
      if (oldMode === undefined) delete mutableEnv.NODE_ENV;
      else mutableEnv.NODE_ENV = oldMode;
      if (oldSecret === undefined) delete process.env.UNSUBSCRIBE_SECRET;
      else process.env.UNSUBSCRIBE_SECRET = oldSecret;
    }
  });
});

describe("parseVipAccess", () => {
  const good = { locale: "ka", recipientName: "  Dana  ", contactId: "c1", viewCount: 3 };

  it("reads a link", () => {
    const link = parseVipAccess("AbCdEfGhIjKl", good);
    assert.equal(link?.recipientName, "Dana");
    assert.equal(link?.viewCount, 3);
    assert.equal(link?.revokedAt, null);
  });

  it("refuses a malformed id or an unknown language", () => {
    assert.equal(parseVipAccess("short", good), null);
    assert.equal(parseVipAccess("AbCdEfGhIjKl", { ...good, locale: "de" }), null);
  });

  it("reads the personal manager only as a broker id, and a link made before managers as none", () => {
    assert.equal(parseVipAccess("AbCdEfGhIjKl", { ...good, managerId: "Br0ker01" })?.managerId, "Br0ker01");
    assert.equal(parseVipAccess("AbCdEfGhIjKl", good)?.managerId, null);
    for (const managerId of ["", "../x", "a".repeat(41), 7]) assert.equal(parseVipAccess("AbCdEfGhIjKl", { ...good, managerId })?.managerId, null);
  });
});

describe("parseVipPage: never less than a page", () => {
  it("is the repo's copy when nothing is stored", () => {
    assert.deepEqual(parseVipPage(undefined), DEFAULT_VIP_PAGE);
    assert.deepEqual(parseVipPage({}), DEFAULT_VIP_PAGE);
  });

  it("takes a field written in Georgian alone", () => {
    const page = parseVipPage({ title: { ka: "ახალი სათაური" } });
    assert.equal(page.title.ka, "ახალი სათაური");
    assert.equal(page.title.en, "");
    assert.deepEqual(page.lead, DEFAULT_VIP_PAGE.lead);
  });

  it("falls back per field when the source language is missing", () => {
    const page = parseVipPage({ title: { en: "English only" } });
    assert.deepEqual(page.title, DEFAULT_VIP_PAGE.title);
  });

  it("keeps usable rows of a list and drops the rest", () => {
    const page = parseVipPage({
      benefits: [{ title: { ka: "ერთი" } }, { title: { en: "no source" } }, "junk"],
    });
    assert.equal(page.benefits.length, 1);
    assert.equal(page.benefits[0].title.ka, "ერთი");
  });

  it("treats an emptied list as a broken one", () => {
    assert.deepEqual(parseVipPage({ steps: [] }).steps, DEFAULT_VIP_PAGE.steps);
  });

  it("caps lengths and list sizes", () => {
    const long = "x".repeat(5_000);
    const page = parseVipPage({
      lead: { ka: long },
      benefits: Array.from({ length: 20 }, () => ({ title: { ka: "t" } })),
    });
    assert.equal(page.lead.ka.length, PAGE_LIMITS.long);
    assert.equal(page.benefits.length, PAGE_LIMITS.maxBlocks);
  });
});

describe("pdfProblem", () => {
  const pdf = (size: number) => {
    const bytes = new Uint8Array(size);
    bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    return bytes;
  };

  it("accepts a PDF under the cap", () => {
    assert.equal(pdfProblem(pdf(40_000)), null);
    assert.equal(pdfProblem(pdf(MAX_FILE_BYTES)), null);
  });

  it("names what is wrong otherwise", () => {
    assert.equal(pdfProblem(new Uint8Array()), "empty");
    assert.equal(pdfProblem(pdf(MAX_FILE_BYTES + 1)), "tooLarge");
    assert.equal(pdfProblem(new TextEncoder().encode("not a pdf at all")), "notPdf");
  });

  it("fits a full-size upload inside the rule's base64 cap", () => {
    // firestore.rules allows 960000 characters of base64.
    assert.ok(Math.ceil(MAX_FILE_BYTES / 3) * 4 <= 960_000);
  });
});

describe("copy rules on the VIP text visitors read", () => {
  const strings: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === "string") strings.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(DEFAULT_VIP_PAGE);
  collect(dict.vip);
  collect(dict.meta.vipTitle);
  collect(dict.meta.vipDescription);

  it("has every language written", () => {
    const localized = [DEFAULT_VIP_PAGE.title, DEFAULT_VIP_PAGE.lead] as Localized[];
    for (const field of localized) {
      for (const locale of locales) assert.ok(field[locale], locale);
    }
  });

  it("has no em dash, no 'boutique', no auction word, no 'confidential'", () => {
    for (const text of strings) {
      assert.ok(!text.includes("—"), `em dash in: ${text}`);
      assert.ok(!/boutique|butik|бутик/i.test(text), `boutique in: ${text}`);
      assert.ok(!/ლოტ|\bлот/i.test(text), `lot in: ${text}`);
      assert.ok(!/confidential|конфиденц|კონფიდენც/i.test(text), `confidential in: ${text}`);
    }
  });
});

describe("firestore.rules names the same pages and files", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const listAfter = (anchor: string) => {
    const match = rules.match(new RegExp(`${anchor} in \\[([^\\]]*)\\]`));
    assert.ok(match, anchor);
    return [...match[1].matchAll(/'([^']*)'/g)].map((value) => value[1]);
  };

  it("pages", () => assert.deepEqual(listAfter("pageId"), [...PAGE_IDS]));
  it("files", () => assert.deepEqual(listAfter("fileId"), [...FILE_IDS]));
});
