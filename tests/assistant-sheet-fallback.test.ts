import test from "node:test";
import assert from "node:assert/strict";
import { LINK_COPY, WORKBOOK_BYTES } from "../lib/assistant-links";
import { listGoogleLink, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { sheetExportHost } from "../lib/assistant/google-sheet-export";
import { downloadLinkFile } from "../lib/assistant-link-client";

/** A named API size refusal, followed by the real public-export redirect
 * shape. Every other refusal must leave the existing path unchanged. */
const id = "large_public_sheet_123", uid = "office", key = "isolated-sheet-key", url = "https://docs.google.com/spreadsheets/d/" + id + "/edit";
const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes = new Uint8Array([80, 75, 3, 4, ...new Uint8Array(1024)]);
function fixture(options: { reason?: string; redirect?: string; address?: string; response?: () => Response; version?: string } = {}) {
  const calls: string[] = [], resolved: string[] = [];
  const io: GoogleIO = { resolve: async host => { resolved.push(host); return [{ address: options.address ?? "142.250.1.1" }]; }, fetch: async (input, init) => {
    const u = new URL(String(input)); calls.push(u.href);
    if (u.hostname === "www.googleapis.com") {
      if (u.pathname.endsWith("/export")) return Response.json({ error: { errors: [{ reason: options.reason ?? "exportSizeLimitExceeded" }] } }, { status: 403 });
      return Response.json({ id, name: "Large prices", mimeType: "application/vnd.google-apps.spreadsheet", modifiedTime: "2026-10-15T08:00:00Z", version: options.version ?? "1", capabilities: { canDownload: true } });
    }
    assert.equal(init?.credentials, "omit"); assert.equal(init?.redirect, "manual");
    assert.deepEqual([...new Headers(init?.headers).keys()], ["accept-encoding"]);
    if (u.hostname === "docs.google.com") {
      assert.equal(u.pathname, "/spreadsheets/d/" + id + "/export"); assert.equal(u.searchParams.get("format"), "xlsx");
      return new Response(null, { status: 302, headers: { location: options.redirect ?? "https://doc-00-a4-sheets.googleusercontent.com/export/signed-path" } });
    }
    return options.response?.() ?? new Response(bytes, { headers: { "content-type": mime, "content-length": String(bytes.length) } });
  } };
  return { io, calls, resolved };
}
async function select(f: ReturnType<typeof fixture>) {
  const listing = await listGoogleLink(url, uid, key, AbortSignal.timeout(1000), f.io);
  return { file: listing.files[0], ...selectGoogleFiles(listing.files.map(file => file.ticket), uid, key) };
}
test("size refusal uses exactly one key-free public export and keeps the browser workbook path", async () => {
  const f = fixture(), selection = await select(f);
  const response = await downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io);
  const file = await downloadLinkFile(response, selection.file, AbortSignal.timeout(1000), () => {});
  assert.equal(file.name, "Large prices.xlsx"); assert.equal(file.type, mime); assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
  assert.deepEqual(f.resolved, ["docs.google.com", "doc-00-a4-sheets.googleusercontent.com"]);
  assert.equal(f.calls.filter(value => value.includes("docs.google.com")).length, 1);
});
test("permission, quota and version refusals never attempt the fallback", async () => {
  for (const reason of ["notFound", "cannotDownloadFile", "quotaExceeded", "keyInvalid"]) {
    const f = fixture({ reason }), selection = await select(f);
    await assert.rejects(() => downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io));
    assert.equal(f.calls.some(value => value.includes("docs.google.com")), false);
  }
  const f = fixture(), selection = await select(f), changed = fixture({ version: "2" });
  await assert.rejects(() => downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), changed.io), { message: LINK_COPY.changed });
  assert.equal(changed.calls.length, 1);
});
test("only the Sheets export shard pattern is allowed, with public DNS rechecked on redirects", async () => {
  for (const host of ["evil.googleusercontent.com", "doc-00-a4-docs.googleusercontent.com", "doc-00-a4-sheets.googleusercontent.com.evil.test", "accounts.google.com"]) assert.equal(sheetExportHost(host), false);
  for (const redirect of ["http://doc-00-a4-sheets.googleusercontent.com/export", "https://user@doc-00-a4-sheets.googleusercontent.com/export", "https://doc-00-a4-sheets.googleusercontent.com:444/export", "https://accounts.google.com/login", "https://evil.googleusercontent.com/x"]) {
    const f = fixture({ redirect }), selection = await select(f);
    await assert.rejects(() => downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io), { message: LINK_COPY.exportLarge });
    assert.equal(f.calls.filter(value => !value.includes("www.googleapis.com")).length, 1);
  }
  for (const address of ["127.0.0.1", "169.254.169.254", "::ffff:127.0.0.1"]) {
    const f = fixture({ address }), selection = await select(f);
    await assert.rejects(() => downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io), { message: LINK_COPY.exportLarge });
    assert.equal(f.calls.some(value => value.includes("docs.google.com")), false);
  }
  const f = fixture(), selection = await select(f);
  f.io.resolve = async host => [{ address: host === "docs.google.com" ? "142.250.1.1" : "10.0.0.1" }];
  await assert.rejects(() => downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io), { message: LINK_COPY.exportLarge });
  assert.equal(f.calls.some(value => value.includes("googleusercontent.com")), false);
});
test("fallback rejects login HTML, false PK files, declared/streamed overflow and truncated exports with the existing plain message", async () => {
  for (const response of [() => new Response("<html>Sign in</html>", { headers: { "content-type": "text/html" } }), () => new Response("not an xlsx", { headers: { "content-type": mime } }), () => new Response(bytes, { headers: { "content-type": mime, "content-length": String(WORKBOOK_BYTES + 1) } }), () => new Response(bytes, { headers: { "content-type": mime, "content-length": String(bytes.length + 1) } }), () => new Response(new ReadableStream({ start(c) { c.enqueue(bytes); c.enqueue(new Uint8Array(WORKBOOK_BYTES)); c.close(); } }), { headers: { "content-type": mime } })]) {
    const f = fixture({ response }), selection = await select(f);
    await assert.rejects(async () => { const r = await downloadGoogleFile(selection.ticket, id, uid, key, AbortSignal.timeout(1000), f.io); await r.arrayBuffer(); }, { message: LINK_COPY.exportLarge });
  }
});
