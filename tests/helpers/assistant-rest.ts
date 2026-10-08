import assert from "node:assert/strict";
import { encodeFields } from "../../lib/firebase/project-drafts";
import { decodeFields } from "../../lib/firebase/projects-read";

/** Broker REST with atomic preconditions. Unknown traffic fails closed, so
 * model/media tests cannot accidentally contact a real account. */
export function mockAssistantRest(projectId = "cut-test") {
  const root = `projects/${projectId}/databases/(default)/documents`;
  const docs = new Map<string, { name: string; fields: Record<string, unknown>; updateTime: string }>();
  const writes: unknown[][] = [], original = globalThis.fetch; let clock = 0;
  const commits: { writes: unknown[]; before: Map<string, { name: string; fields: Record<string, unknown>; updateTime: string }>; requestTime: string }[] = [];
  const time = () => `2026-10-07T10:00:00.${String(++clock).padStart(6, "0")}Z`;
  // Like the real service, return map fields in an order of its own (reversed
  // here), so nothing may depend on the key order it wrote.
  const reorder = (fields: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.keys(fields).reverse().map(k => {
    const v = fields[k] as { mapValue?: { fields?: Record<string, unknown> }; arrayValue?: { values?: unknown[] } };
    if (v?.mapValue?.fields) return [k, { mapValue: { fields: reorder(v.mapValue.fields) } }];
    if (v?.arrayValue?.values) return [k, { arrayValue: { values: v.arrayValue.values.map(x => (x as { mapValue?: { fields?: Record<string, unknown> } })?.mapValue?.fields ? { mapValue: { fields: reorder((x as { mapValue: { fields: Record<string, unknown> } }).mapValue.fields) } } : x) } }];
    return [k, v];
  }));
  const put = (path: string, value: object) => { docs.set(path, { name: `${root}/${path}`, fields: reorder(encodeFields(value as Record<string, unknown>)), updateTime: time() }); };
  globalThis.fetch = async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init), url = new URL(request.url);
    assert.equal(url.hostname, "firestore.googleapis.com", "Only mocked broker storage may be contacted");
    const path = decodeURIComponent(url.pathname.split("/documents")[1] ?? ""), body = request.method === "POST" ? await request.json() : null;
    // Firebase ID tokens cannot begin a REST transaction. Do not let this
    // shared fixture reintroduce the production failure fixed in 98f27f7.
    if (path === ":beginTransaction" || body?.transaction) return new Response("REST transactions require Google OAuth", { status: 403 });
    if (path.endsWith(":runQuery")) {
      const prefix = `${path.slice(1, -9)}${path.slice(1, -9) ? "/" : ""}${body.structuredQuery.from[0].collectionId}/`;
      const query = body.structuredQuery, field = query.where?.fieldFilter;
      const selected = [...docs.entries()].filter(([p, doc]) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/")
        && (!field || decodeFields(doc.fields)[field.field.fieldPath] === decodeFields({ value: field.value }).value))
        .sort((a, b) => a[1].name.localeCompare(b[1].name)).filter(([, doc]) => !query.startAt || doc.name > query.startAt.values[0].referenceValue).slice(0, query.limit ?? Infinity);
      return Response.json(selected.map(([, document]) => ({ document })));
    }
    if (path === ":commit") {
      writes.push(body.writes);
      for (const w of body.writes) {
        const key = (w.update?.name ?? w.delete).split("/documents/")[1], old = docs.get(key);
        if (w.currentDocument?.exists === false && old || w.currentDocument?.updateTime && old?.updateTime !== w.currentDocument.updateTime) return new Response("", { status: 409 });
        // Mirror the published rule: every projectDrafts write must stamp
        // updatedAt with the request time. Rewriting the stored value was
        // refused live on 2026-10-07 while this mock accepted it.
        const stamped = (w as { updateTransforms?: { fieldPath: string; setToServerValue?: string }[] }).updateTransforms?.some(t => t.fieldPath === "updatedAt" && t.setToServerValue === "REQUEST_TIME");
        if (w.update && key.startsWith("projectDrafts/") && !stamped) return new Response("", { status: 403 });
      }
      const stamp = time();
      commits.push({ writes: structuredClone(body.writes), before: structuredClone(docs), requestTime: stamp });
      return Response.json({ writeResults: body.writes.map((w: { update?: { name: string; fields: Record<string, unknown> }; delete?: string; updateTransforms?: { fieldPath: string }[] }) => {
        const key = (w.update?.name ?? w.delete!).split("/documents/")[1];
        if (w.delete) docs.delete(key);
        else { const fields = structuredClone(w.update!.fields); for (const t of w.updateTransforms ?? []) fields[t.fieldPath] = { timestampValue: stamp }; docs.set(key, { name: w.update!.name, fields: reorder(fields), updateTime: stamp }); }
        return { updateTime: stamp, transformResults: (w.updateTransforms ?? []).map(() => ({ timestampValue: stamp })) };
      }) });
    }
    const document = docs.get(path.slice(1)); return document ? Response.json(document) : new Response("", { status: 404 });
  };
  return { docs, writes, commits, put, read: (path: string) => decodeFields(docs.get(path)?.fields), restore: () => { globalThis.fetch = original; } };
}
