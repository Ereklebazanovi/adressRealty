import { afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";

/* The protected admin import must not become a second public VIP API. */
for (const key of [
  "API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET",
  "MESSAGING_SENDER_ID", "APP_ID",
]) {
  process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "test";
}

type Handler = typeof import("@/app/api/admin/demo-projects/route");
let handler: Handler;
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
before(async () => { handler = await import("@/app/api/admin/demo-projects/route"); });

describe("protected repo portfolio import", () => {
  it("rejects a request without a broker token", async () => {
    const response = await handler.GET(new Request("https://example.test/api/admin/demo-projects"));
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  });

  it("rejects a signed-in account without an admin grant", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) =>
      String(input).includes("accounts:lookup")
        ? Response.json({ users: [{ localId: "visitor" }] })
        : new Response(null, { status: 403 })) as typeof fetch;
    const response = await handler.GET(new Request("https://example.test/api/admin/demo-projects", {
      headers: { authorization: "Bearer valid-token" },
    }));
    assert.equal(response.status, 403);
  });

  it("returns the fallback portfolio only after both checks", async () => {
    const urls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return String(input).includes("accounts:lookup")
        ? Response.json({ users: [{ localId: "broker" }] })
        : Response.json({ admin: true });
    }) as typeof fetch;
    const response = await handler.GET(new Request("https://example.test/api/admin/demo-projects", {
      headers: { authorization: "Bearer valid-token" },
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const projects = (await response.json()) as { slug: string }[];
    assert.ok(projects.some((project) => project.slug === "lisi-lake-villas"));
    assert.equal(urls.length, 2);
  });
});
