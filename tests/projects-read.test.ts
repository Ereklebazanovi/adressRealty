import { afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";

/*
 * `readProjects` is the one gate between a VIP project and every public list
 * on the site - catalogue, home page, location filter, sitemap. These tests
 * drive the real function against a mocked Firestore REST answer.
 *
 * Since VIP closed (2026-09-29) the anonymous read is a `runQuery` for
 * `visibility == "public"`, because the rules refuse a VIP document to it
 * and a rule is not a filter. VIP comes only through the server's service
 * account, which these tests never have - so they pin what happens without
 * it, which is the state a misconfigured deploy would be in.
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
delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

type Reader = typeof import("@/lib/firebase/projects-read");
let read: Reader;

const realFetch = globalThis.fetch;
const realError = console.error;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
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
      visibility: s("public"),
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

type Call = { url: string; init: RequestInit | undefined };

/**
 * A `runQuery` answer: one entry per document, or - when nothing matched -
 * the single `readTime` entry Firestore sends instead of an empty array.
 */
function answer(documents: unknown[], status = 200) {
  const calls: Call[] = [];
  const readTime = "2026-09-29T00:00:00Z";
  const body = documents.length
    ? documents.map((document) => ({ document, readTime }))
    : [{ readTime }];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).includes("/availability/")) return new Response("{}", { status: 404 });
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return calls;
}

/** Swallows the expected "privileged read unavailable" line, and keeps it. */
function captureErrors() {
  const lines: string[] = [];
  console.error = (...args: unknown[]) => {
    lines.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "));
  };
  return lines;
}

const slugs = (projects: { slug: string }[]) => projects.map((p) => p.slug).sort();

describe("readProjects, the anonymous read", () => {
  it("removes hidden prices at the public reader, while retaining the project", async () => {
    answer([doc("hidden", { pricesHidden: { booleanValue: true }, pricePerSqmUsd: n(1450), parking: map({ spaces: n(207), priceUsd: n(22000) }) })]);
    const [project] = await read.readProjects({ fresh: true });
    assert.equal(project.pricesHidden, true);
    assert.equal(project.priceUsd, 0); assert.equal(project.pricePerSqmUsd, 0);
    assert.equal(project.plans[0].priceFromUsd, 0); assert.equal(project.parking?.priceUsd, 0);
  });
  it("asks Firestore for public projects only", async () => {
    const calls = answer([doc("open")]);
    await read.readProjects();
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /documents:runQuery\?/);
    assert.equal(calls[0].init?.method, "POST");
    const query = JSON.parse(String(calls[0].init?.body)).structuredQuery;
    assert.deepEqual(query.from, [{ collectionId: "projects" }]);
    assert.deepEqual(query.where, {
      fieldFilter: {
        field: { fieldPath: "visibility" },
        op: "EQUAL",
        value: { stringValue: "public" },
      },
    });
    // No orderBy: it would silently drop a document without the field.
    assert.equal(query.orderBy, undefined);
  });

  it("drops a VIP document even if one comes back", async () => {
    answer([doc("open"), doc("closed", { visibility: s("vip") })]);
    assert.deepEqual(slugs(await read.readProjects()), ["open"]);
  });

  it("does not advertise manual prices after a failed board read", async () => {
    answer([doc("open")]);
    const mocked = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) =>
      String(url).includes("/availability/")
        ? new Response("{}", { status: 503 })
        : mocked(url, init)) as typeof fetch;
    assert.deepEqual(await read.readProjects(), []);
  });

  it("reads board figures with the same freshness policy as the project", async () => {
    answer([doc("open")]);
    const mocked = globalThis.fetch;
    const calls: RequestInit[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      if (!String(url).includes("/availability/")) return mocked(url, init);
      calls.push(init ?? {});
      return new Response(JSON.stringify({fields:{units:list([map({block:s("A"),floor:n(1),number:s("101"),plan:s("სტუდიო"),areaSqm:n(35),priceUsd:n(62000),status:s("available"),views:list([])})])}}));
    }) as typeof fetch;
    const [project] = await read.readProjects({fresh:true});
    assert.equal(project.priceUsd,62000);
    assert.equal(project.minAreaSqm,35);
    assert.equal(calls[0].cache,"no-store");
  });

  it("never lists an unfinished project", async () => {
    answer([doc("open"), doc("draft", { plans: list([]) }), doc("faceless", { image: s("") })]);
    assert.deepEqual(slugs(await read.readProjects()), ["open"]);
  });

  it("reads an empty result as an empty showcase, not as the demo portfolio", async () => {
    answer([]);
    assert.deepEqual(await read.readProjects(), []);
  });

  it("shows nothing rather than the demo portfolio when the read fails", async () => {
    // The six demo buildings are fiction; real buyers must never see them.
    answer([], 500);
    assert.deepEqual(await read.readProjects(), []);
    globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
    assert.deepEqual(await read.readProjects(), []);
  });
});

describe("readProjects with VIP, without the service account", () => {
  it("serves the public portfolio rather than an empty one", async () => {
    const errors = captureErrors();
    answer([doc("open"), doc("other")]);
    assert.deepEqual(slugs(await read.readProjects({ includeVip: true })), ["open", "other"]);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /privileged read unavailable/);
  });

  it("never falls back to the demo VIP project, even when the public read fails too", async () => {
    captureErrors();
    answer([], 500);
    assert.deepEqual(await read.readProjects({ includeVip: true }), []);
  });

  it("does not find a VIP project by slug", async () => {
    captureErrors();
    answer([doc("open"), doc("closed", { visibility: s("vip") })]);
    assert.equal(await read.readProjectBySlug("closed", { includeVip: true }), null);
    answer([doc("open")]);
    assert.equal((await read.readProjectBySlug("open", { includeVip: true }))?.slug, "open");
  });

  it("keeps a credential for another project, or a malformed one, out of the log", async () => {
    const secret = "PRIVATE-KEY-MATERIAL-THAT-MUST-NOT-BE-LOGGED";
    for (const raw of [
      JSON.stringify({
        project_id: "some-other-project",
        client_email: "reader@some-other-project.iam.gserviceaccount.com",
        private_key: `-----BEGIN PRIVATE KEY-----\n${secret}\n-----END PRIVATE KEY-----\n`,
      }),
      `{"private_key": "${secret}"`,
    ]) {
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON = raw;
      const errors = captureErrors();
      answer([doc("open")]);
      assert.deepEqual(slugs(await read.readProjects({ includeVip: true })), ["open"]);
      assert.ok(errors.every((line) => !line.includes(secret)));
    }
  });
});
