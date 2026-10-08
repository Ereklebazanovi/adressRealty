import test from "node:test";
import assert from "node:assert/strict";
import { ORIGINAL_BYTES, LINK_COPY, parseDeveloperLink, attachmentLinksIn, replaceAttachmentLinks } from "../lib/assistant-links";
import { listDeveloperLink, listAttachmentLinks, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { handleGoogleLink } from "../lib/assistant/google-link-route";
import { downloadLinkFile } from "../lib/assistant-link-client";

/** Production adapter with a fully isolated transport. A leaked key, automatic
 * redirect, unsafe target or model/storage request makes the fixture fail. */
const url = "https://showfiles.net/1VHuay3U.jpg", key = "server-only-mock-key", uid = "broker";
const jpeg = new Uint8Array([255, 216, 255, ...new Uint8Array(4096)]);
function transport(options: { type?: string; bytes?: Uint8Array; length?: number | null; redirect?: string; address?: string; version?: string } = {}) {
  const calls: { url: string; method: string }[] = [];
  const io: GoogleIO = { resolve: async () => [{ address: options.address ?? "104.21.80.1" }], fetch: async (input, init) => {
    const target = String(input); assert.equal(new URL(target).hostname, "showfiles.net");
    assert.equal(init?.redirect, "manual"); assert.equal(init?.cache, "no-store");
    assert.equal(new Headers(init?.headers).has("authorization"), false);
    assert.equal(new Headers(init?.headers).has("X-Goog-Api-Key"), false);
    assert.equal(new Headers(init?.headers).has("X-Goog-Drive-Resource-Keys"), false);
    calls.push({ url: target, method: init?.method ?? "GET" });
    if (options.redirect && !target.endsWith("/redirected.jpg")) return new Response(null, { status: 302, headers: { location: options.redirect } });
    const bytes = options.bytes ?? jpeg;
    return new Response(init?.method === "HEAD" ? null : new Uint8Array(bytes), { headers: { "content-type": options.type ?? "image/jpeg", "etag": options.version ?? '"v1"', "last-modified": "Thu, 08 Oct 2026 08:00:00 GMT", ...(options.length === null ? {} : { "content-length": String(options.length ?? bytes.length) }) } });
  } };
  return { io, calls };
}
test("exact developer HTTPS image/PDF links form one listing and preserve apartment/Google filename mappings", async () => {
  assert.ok(parseDeveloperLink(url));
  for (const bad of [url.replace("https:", "http:"), "https://showfiles.net.evil.test/x.jpg", "https://user:secret@showfiles.net/x.jpg", "https://showfiles.net:444/x.pdf", "https://showfiles.net/x.svg", "https://127.0.0.1/x.jpg", "https://showfiles.net/x.xlsx"]) assert.equal(parseDeveloperLink(bad), null);
  const text = `№406: ${url}\n№801: https://showfiles.net/1V6wysKv.jpg`;
  assert.equal(attachmentLinksIn(text).length, 2);
  const f = transport(), listing = await listAttachmentLinks(attachmentLinksIn(text), uid, key, AbortSignal.timeout(5000), f.io);
  assert.equal(listing.files.length, 2); assert.ok(listing.files.every(f => f.selected && f.links?.length === 1));
  const names = new Map(listing.files.map(f => [f.links![0], [f.name]]));
  names.set("https://drive.google.com/file/d/file_public_123/view", ["Prices.pdf"]);
  assert.equal(replaceAttachmentLinks(text, names), "№406: 1VHuay3U.jpg\n№801: 1V6wysKv.jpg");
  assert.equal(replaceAttachmentLinks("Read https://drive.google.com/file/d/file_public_123/view", names), "Read Prices.pdf");
});
test("developer originals use owner/expiry sealed selections, exact versions, signature/type checks and browser assembly", async () => {
  const f = transport(), listing = await listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), f.io);
  const selection = selectGoogleFiles(listing.files.map(f => f.ticket), uid, key);
  assert.throws(() => selectGoogleFiles(listing.files.map(f => f.ticket), "other-broker", key));
  assert.throws(() => selectGoogleFiles(listing.files.map(f => f.ticket), uid, key, Date.now() + 700000));
  const response = await downloadGoogleFile(selection.ticket, listing.files[0].id, uid, key, AbortSignal.timeout(5000), f.io);
  const file = await downloadLinkFile(response, listing.files[0], AbortSignal.timeout(5000), () => {});
  assert.equal(file.name, "1VHuay3U.jpg"); assert.equal(file.size, jpeg.length); assert.deepEqual(new Uint8Array(await file.arrayBuffer()), jpeg);
  assert.deepEqual(f.calls.map(c => c.method), ["HEAD", "GET"]);
  await assert.rejects(() => downloadGoogleFile(selection.ticket, listing.files[0].id, uid, key, AbortSignal.timeout(5000), transport({ version: '"v2"' }).io));
  await assert.rejects(() => downloadGoogleFile(selection.ticket, listing.files[0].id, uid, key, AbortSignal.timeout(5000), transport({ bytes: new Uint8Array(jpeg.length) }).io));
  await assert.rejects(() => listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), transport({ type: "text/html" }).io));
  const pdf = transport({ type: "application/pdf", bytes: new TextEncoder().encode("%PDF-1.7\n" + "x".repeat(2048)) });
  const pdfListing = await listDeveloperLink("https://showfiles.net/original.pdf", uid, key, AbortSignal.timeout(5000), pdf.io);
  assert.equal((await listDeveloperLink("https://showfiles.net/contract.pdf", uid, key, AbortSignal.timeout(5000), pdf.io)).files[0].selected, true);
  const pdfSelection = selectGoogleFiles(pdfListing.files.map(f => f.ticket), uid, key);
  assert.ok((await downloadGoogleFile(pdfSelection.ticket, pdfListing.files[0].id, uid, key, AbortSignal.timeout(5000), pdf.io)).headers.get("content-type")?.includes("application/pdf"));
  const unknown = transport({ length: null }), unknownListing = await listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), unknown.io);
  const unknownSelection = selectGoogleFiles(unknownListing.files.map(f => f.ticket), uid, key);
  const unknownResponse = await downloadGoogleFile(unknownSelection.ticket, unknownListing.files[0].id, uid, key, AbortSignal.timeout(5000), transport().io);
  assert.equal((await downloadLinkFile(unknownResponse, unknownListing.files[0], AbortSignal.timeout(5000), () => {})).size, jpeg.length);
  const large = await listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), transport({ length: ORIGINAL_BYTES + 1 }).io);
  assert.equal(large.files[0].disabled, LINK_COPY.large); assert.equal(large.files[0].selected, false);
});
test("all direct targets and manual redirect hops refuse private/reserved addresses, credentials and foreign hosts", async () => {
  for (const address of ["127.0.0.1", "10.0.0.1", "192.168.1.1", "198.18.0.1", "::1", "fc00::1", "2001:db8::1", "2001:0db8::1", "2001:2::1", "2002:7f00:1::1", "3fff::1", "::ffff:127.0.0.1"]) {
    const f = transport({ address }); await assert.rejects(() => listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), f.io)); assert.equal(f.calls.length, 0);
  }
  for (const redirect of ["https://evil.test/x.jpg", "http://showfiles.net/x.jpg", "https://user:secret@showfiles.net/x.jpg", "https://showfiles.net:444/x.jpg"]) {
    const f = transport({ redirect }); await assert.rejects(() => listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), f.io)); assert.equal(f.calls.length, 1);
  }
  const safe = transport({ redirect: "https://showfiles.net/redirected.jpg" });
  assert.equal((await listDeveloperLink(url, uid, key, AbortSignal.timeout(5000), safe.io)).files.length, 1);
});
test("the authenticated HTTP list accepts several links in one metadata request without storage or inference", async () => {
  const f = transport(), req = new Request("https://office.test/api/admin/assistant/links", { method: "POST", headers: { origin: "https://office.test", "content-type": "application/json" }, body: JSON.stringify({ action: "list", urls: [url, "https://showfiles.net/1V6wysKv.jpg"] }) });
  const response = await handleGoogleLink(req, { verify: async () => ({ ok: true, uid }), key, io: f.io });
  assert.equal(response.status, 200); assert.equal((await response.json()).files.length, 2);
  const missing = await handleGoogleLink(new Request(req, { body: JSON.stringify({ action: "list", urls: [url] }) }), { verify: async () => ({ ok: true, uid }), key: "", io: f.io });
  assert.equal(missing.status, 503); assert.equal((await missing.json()).error, LINK_COPY.setup);
});
