import { bearerToken, verifyAdmin } from "@/lib/firebase/verify-admin";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { DraftStoreError, ProjectDraftStore } from "@/lib/firebase/project-drafts";
import type { DraftToolCall } from "@/lib/project-draft-tools";

/**
 * This endpoint persists private proposals, never live content. Every action
 * is authenticated before any document read, and only model tools are accepted
 * by apply; publication/edit confirmation deliberately has no HTTP action.
 */
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function handle(request: Request) {
  if (!isFirebaseConfigured) return json({ error: "Firebase is not configured." }, 503);
  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) return json({ error: admin.error }, admin.status);
    const store = new ProjectDraftStore({ uid: admin.uid, token: bearerToken(request) });
    const url = new URL(request.url);
    if (request.method === "GET") return json(url.searchParams.has("id") ? await store.getOwn(url.searchParams.get("id")!) : { drafts: await store.listOwn() });
    if (request.method === "DELETE") {
      await store.deleteOwn(url.searchParams.get("id") ?? "", url.searchParams.get("updateTime") ?? "");
      return json({ deleted: true });
    }
    if (Number(request.headers.get("content-length") ?? 0) > 1_500_000) return json({ error: "Request is too large." }, 413);
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > 1_500_000) return json({ error: "Request is too large." }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: "Invalid JSON." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Expected an action object." }, 400);
    const allowed: Record<string, string[]> = { create: ["action", "slug", "kind", "visibility"], apply: ["action", "id", "updateTime", "calls"] };
    if (!allowed[body.action] || Object.keys(body).some(k => !allowed[body.action].includes(k))) return json({ error: "Unsupported action or property. Confirmation is not an API action." }, 400);
    if (body.action === "create") {
      if (typeof body.slug !== "string") return json({ error: "A slug is required." }, 400);
      return json(await store.create({ slug: body.slug, kind: body.kind, visibility: body.visibility }), 201);
    }
    if ((body.id !== undefined && typeof body.id !== "string") || (body.updateTime !== undefined && typeof body.updateTime !== "string")) return json({ error: "Invalid draft id or updateTime." }, 400);
    return json(await store.apply(body.id ?? null, body.updateTime ?? null, body.calls as DraftToolCall[]));
  } catch (error) {
    return json({ error: error instanceof DraftStoreError ? error.message : "Draft request failed; no automatic retry was attempted." }, error instanceof DraftStoreError ? error.status : 502);
  }
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
