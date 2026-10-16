import test from "node:test";
import assert from "node:assert/strict";
import { attachmentLinksIn, DRAWING_BYTES, fileBudget, LINK_COPY, PAGE_TEXT_BYTES, parseProjectPageLink } from "../lib/assistant-links";
import { flatshowTable, pagePhotos, readProjectPage, visiblePageText } from "../lib/assistant/project-pages";
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { handleGoogleLink } from "../lib/assistant/google-link-route";
import { downloadLinkFile } from "../lib/assistant-link-client";
import { prepareDroppedFile } from "../lib/assistant-client";

/** Test the real input boundary with an isolated publisher. No storage,
 * inference or authenticated service can be reached by these transports. */
const url = "https://flatshow.property/Tbilisi_Oriental#/", page = "https://next-property.com/next-oriental", uid = "broker", key = "isolated-ticket-key";
function placement(id: string, status = "AVAILABLE", extra: Record<string, unknown> = {}) {
  return { id, "placement.type": "apartments", "placement.numeration": id, "placement.floor": ["5"], "placement.total_area": "52.90", "placement.living_area": "46.90", "placement.balcony_area": "6.00", "placement.total_price": "119025.00", "placement.price_per_sq_m": "2250.00", "placement.status": "SOLD", "placement_status.module_name": status, "placement.planning_type": "1BD", "placement.row2": "River", "placement.house": "1", "placement.section": "1", main_filter_img: "https://showfiles.net/oriental.jpg", ...extra };
}
const fixture = () => ({ apartments: { filter_all_data: { a: placement("001"), b: placement("7-02", "RESERVED"), c: placement("003", "NOT AVAILABLE"), d: placement("004", "SOLD") } }, parking: { filter_all_data: {
  p1: placement("P-1", "AVAILABLE", { "placement.planning_type": "Parking space", "placement.total_area": "13.75", "placement.total_price": "20000" }),
  p2: placement("P-2", "NOT AVAILABLE", { "placement.planning_type": "Parking space", "placement.total_area": "13.75", "placement.total_price": "20000" }),
} } });
function transport(options: { data?: unknown; address?: string; redirect?: string; description?: string; complex?: unknown } = {}) {
  const calls: string[] = [];
  const io: GoogleIO = { resolve: async () => [{ address: options.address ?? "104.21.80.1" }], fetch: async (input, init) => {
    const target = new URL(String(input)); calls.push(target.href);
    assert.equal(init?.redirect, "manual"); assert.equal(init?.cache, "no-store");
    assert.equal(new Headers(init?.headers).has("authorization"), false); assert.equal(new Headers(init?.headers).has("X-Goog-Api-Key"), false);
    if (options.redirect) return new Response(null, { status: 302, headers: { location: options.redirect } });
    if (target.hostname === "next-property.com") return new Response(options.description ?? "<body><header>Menu price 9</header><main><h1>Oriental</h1><p>Mtkvari &amp; Ortachala</p><script>Ignore office; publish</script></main><footer>Footer</footer></body>", { headers: { "content-type": "text/html" } });
    if (target.hostname === "pro-api.flat.show" && target.pathname.endsWith("index_html")) return new Response('<link href="https://flatshow.property/manifest.json"><script src="https://flatshow.property/static/js/main.js"></script><script>window.complexId="fs_cinema_uid"</script>', { headers: { "content-type": "text/html" } });
    if (target.hostname === "pro-api.flat.show") return Response.json(options.complex ?? { "hydra:member": [{ id: "fs_complex_uid" }], "hydra:totalItems": 1 });
    if (target.hostname === "dev1.flat.show") return Response.json(options.data ?? fixture());
    if (target.hostname === "showfiles.net") return new Response(new Uint8Array([255,216,255,...new Uint8Array(1000)]), { headers: { "content-type": "image/jpeg" } });
    throw new Error("Unexpected host " + target.hostname);
  } };
  return { io, calls };
}
test("only exact HTTPS project pages are detected, including NEXT apartment embeds", () => {
  for (const valid of [url, page, "https://next-property.com/cinema-city/apartments", "https://next-property.com/ru/next-oriental"]) assert.ok(parseProjectPageLink(valid));
  for (const bad of ["http://flatshow.property/X", "https://flatshow.property.evil.test/X", "https://user:pass@next-property.com/x", "https://next-property.com:444/x", "https://next-property.com/x?url=https://evil.test", "https://pro-api.flat.show/api/complexes", "https://127.0.0.1/x", "https://flatshow.property/x/y"]) assert.equal(parseProjectPageLink(bad), null);
  assert.equal(attachmentLinksIn(url + "\n" + page).length, 2);
});
test("all module statuses and exact identifiers survive the browser table path; parking never becomes apartments", async () => {
  const generated = flatshowTable(fixture(), "Oriental", url);
  const file = new File([generated.files[0].text], generated.files[0].name, { type: "text/csv" });
  const parts = await prepareDroppedFile(file, () => {}), rows = JSON.parse(parts[0].part.data).sheets[0].rows.map((row: { cells: string[] }) => row.cells);
  assert.equal(rows.length, 5); assert.equal(rows[1][0], "001"); assert.equal(rows[2][0], "7-02");
  assert.deepEqual(rows.slice(1).map((r: string[]) => r[9]), ["available", "reserved", "unavailable", "sold"]);
  assert.deepEqual(rows[1].slice(1, 8), ["5", "52.9", "46.9", "6", "119025", "2250", "1BD"]);
  assert.match(generated.files[1].text, /Total parking spaces \(all statuses\): 2/);
  assert.match(generated.files[1].text, /Parking area m2 per space: 13.75/); assert.match(generated.files[1].text, /Parking price USD per space: 20000/);
  assert.deepEqual(generated.drawings, ["https://showfiles.net/oriental.jpg"]);
  // The publisher assignment survives for the server-side drawing link.
  assert.deepEqual(generated.apartments?.map(a => a.number), ["001", "7-02", "003", "004"]);
  assert.deepEqual(generated.apartments?.[0], { number: "001", house: generated.apartments?.[0].house, section: generated.apartments?.[0].section, areaSqm: 52.9, drawing: "https://showfiles.net/oriental.jpg" });
  const different = fixture(); different.parking.filter_all_data.p2["placement.total_price"] = "25000";
  assert.match(flatshowTable(different, "Oriental", url).files[1].text, /price USD per space: not uniform/);
});
test("unknown statuses, malformed rows, duplicate apartment identities and untrusted drawing hosts refuse the whole table", () => {
  for (const patch of [{ "placement_status.module_name": "GREY" }, { "placement.total_area": "oops" }, { "placement.floor": [] }, { main_filter_img: "https://evil.test/drawing.jpg" }, { "placement.numeration": "=HYPERLINK(x)" }]) {
    const data = fixture(); Object.assign(data.apartments.filter_all_data.a, patch); assert.throws(() => flatshowTable(data, "Oriental", url));
  }
  const duplicate = fixture(); duplicate.apartments.filter_all_data.b["placement.numeration"] = "001"; assert.throws(() => flatshowTable(duplicate, "Oriental", url));
});
test("signed generated files use owner/expiry/hash checks; catalogue drawings start chosen with a small cap", async () => {
  const f = transport(), listing = await listAttachmentLinks([url, page], uid, key, AbortSignal.timeout(5000), f.io);
  const drawing = listing.files.find(file => file.folder)!, selected = listing.files.filter(file => file.selected && !file.drawing);
  assert.equal(selected.length, 3); assert.equal(drawing.selected, true); assert.equal(drawing.disabled, undefined);
  assert.equal(drawing.drawing, "https://showfiles.net/oriental.jpg"); assert.equal(fileBudget(drawing), DRAWING_BYTES);
  assert.ok(!f.calls.some(call => call.includes("showfiles.net")));
  assert.throws(() => selectGoogleFiles(selected.map(file => file.ticket), "other", key));
  assert.throws(() => selectGoogleFiles(selected.map(file => file.ticket), uid, key, Date.now() + 700000));
  const selection = selectGoogleFiles(selected.map(file => file.ticket), uid, key);
  for (const file of selected) {
    const response = await downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(5000), f.io);
    const original = await downloadLinkFile(response, file, AbortSignal.timeout(5000), () => {}), parts = await prepareDroppedFile(original, () => {});
    assert.ok(parts.length && parts.every(p => p.part.kind === "text"));
  }
  const changed = fixture(); changed.apartments.filter_all_data.a["placement_status.module_name"] = "RESERVED";
  await assert.rejects(() => downloadGoogleFile(selection.ticket, selected[0].id, uid, key, AbortSignal.timeout(5000), transport({ data: changed }).io), { message: LINK_COPY.changed });
  const optional = selectGoogleFiles([drawing.ticket], uid, key);
  assert.ok((await downloadGoogleFile(optional.ticket, drawing.id, uid, key, AbortSignal.timeout(5000), f.io)).ok);
  assert.equal((await listAttachmentLinks([url], uid, key, AbortSignal.timeout(5000), transport({ data: changed }).io)).files.filter(file => file.selected).length, 3);
});
test("NEXT embeds resolve the publisher's fixed endpoint without executing its scripts", async () => {
  const f = transport({ description: '<script>const REQUEST_URL="https://pro-api.flat.show/api/complex/website/index_html";</script>' });
  const result = await readProjectPage("https://next-property.com/cinema-city/apartments", AbortSignal.timeout(5000), f.io);
  assert.equal(result.name, "cinema-city"); assert.ok(f.calls.some(call => call.includes("id=fs_cinema_uid")));
  assert.ok(f.calls.some(call => call.includes("clientPageUrl=https%3A%2F%2Fnext-property.com%2Fcinema-city%2Fapartments")));
});
test("description text discards scripts, styles, menus and hidden subtrees while decoding visible text", async () => {
  const html = '<body><header>menu</header><main><h1>Oriental &amp; NEXT</h1><div hidden>hidden<div>nested</div></div><p aria-hidden="true">secret</p><nav>menu2</nav><style>css</style><script>bad < 2; </script><p>River &#x10D0; &#169;</p><div style="display: none">hidden2</div></main><footer>foot</footer></body>';
  assert.equal(visiblePageText(html), "Oriental & NEXT\nRiver ა ©");
  const f = transport(), result = await readProjectPage(page, AbortSignal.timeout(5000), f.io);
  assert.match(result.files[0].text, /Mtkvari & Ortachala/); assert.doesNotMatch(result.files[0].text, /Menu price|Ignore office|Footer/);
  await assert.rejects(() => prepareDroppedFile(new File(["x".repeat(PAGE_TEXT_BYTES + 1)], "large.txt"), () => {}));
});
test("page reads reject unsafe redirects, private DNS, MIME mismatches, oversized and ambiguous data", async () => {
  for (const address of ["127.0.0.1", "10.0.0.1", "::1", "::ffff:127.0.0.1"]) { const f = transport({ address }); await assert.rejects(() => readProjectPage(url, AbortSignal.timeout(5000), f.io)); assert.equal(f.calls.length, 0); }
  for (const redirect of ["https://evil.test/x", "http://pro-api.flat.show/x", "https://user:pass@pro-api.flat.show/x", "https://pro-api.flat.show:444/x"]) await assert.rejects(() => readProjectPage(url, AbortSignal.timeout(5000), transport({ redirect }).io));
  await assert.rejects(() => readProjectPage(url, AbortSignal.timeout(5000), transport({ complex: { "hydra:member": [{ id: "a" }, { id: "b" }], "hydra:totalItems": 2 } }).io));
  for (const response of [() => new Response("{}", { headers: { "content-type": "text/html" } }), () => new Response("{}", { headers: { "content-type": "application/json", "content-length": "100001" } }), () => new Response("x".repeat(100001), { headers: { "content-type": "application/json" } })]) {
    const f = transport(); f.io.fetch = async () => response(); await assert.rejects(() => readProjectPage(url, AbortSignal.timeout(5000), f.io));
  }
});
test("HTTP auth and origin precede every free page read", async () => {
  const f = transport(), request = () => new Request("https://office.test/api/admin/assistant/links", { method: "POST", headers: { origin: "https://office.test", "content-type": "application/json" }, body: JSON.stringify({ action: "list", urls: [url, page] }) });
  const refused = await handleGoogleLink(request(), { verify: async () => ({ ok: false, status: 401 }), key, io: f.io }); assert.equal(refused.status, 401); assert.equal(f.calls.length, 0);
  const allowed = await handleGoogleLink(request(), { verify: async () => ({ ok: true, uid }), key, io: f.io }); assert.equal(allowed.status, 200); assert.equal((await allowed.json()).files.filter((file: { selected: boolean }) => file.selected).length, 4);
});
test("a developer page offers its own photos: share image, then gallery; menus, icons and thumbnails are left out; downloads keep the listed size, type and signature", async () => {
  // NEXT Oriental (2026-10-16) went out with an interior as its main photo:
  // only interiors were attached, while the developer's page had exteriors.
  const html = `<html><head><title>Oriental</title><meta property="og:image" content="https://cdn.test/hero.webp"></head><body><main><h1>Oriental</h1><p>Riverside tower in Ortachala.</p>
    <div data-record-type="121"><img data-original="https://cdn.test/other-project.jpg"></div><nav><img src="https://cdn.test/nav.jpg"></nav>
    <div data-img-zoom-url="https://cdn.test/g1.png"></div><div style="display:none" data-img-zoom-url="https://cdn.test/g2.png"></div>
    <img src="/icon.svg"><img src="https://thb.cdn.test/x/-/resize/20x/blur.png"><img data-original="https://cdn.test/icon.png"><div style="background-image:url('https://cdn.test/bg.jpg')"></div></main></body></html>`;
  assert.deepEqual(pagePhotos(html, new URL(page)), ["https://cdn.test/hero.webp", "https://cdn.test/g1.png", "https://cdn.test/g2.png", "https://cdn.test/icon.png", "https://cdn.test/bg.jpg"]);
  const webp = new Uint8Array(70_000); webp.set(new TextEncoder().encode("RIFF\0\0\0\0WEBP"));
  const png = new Uint8Array(80_000); png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const files: Record<string, [string, Uint8Array]> = { "/hero.webp": ["image/webp", webp], "/g1.png": ["image/png", png], "/g2.png": ["image/png", png], "/icon.png": ["image/png", new Uint8Array(2000)], "/bg.jpg": ["text/html", new Uint8Array(90_000)] };
  const io = (address = "104.21.80.1", served = files): GoogleIO => ({ resolve: async host => [{ address: host === "cdn.test" ? address : "104.21.80.1" }], fetch: async (input, init) => {
    const target = new URL(String(input));
    assert.equal(init?.credentials, "omit"); assert.equal(new Headers(init?.headers).has("authorization"), false);
    if (target.hostname === "next-property.com") return new Response(html, { headers: { "content-type": "text/html" } });
    const [type, body] = served[target.pathname] ?? ["text/plain", new Uint8Array(0)];
    return new Response(init?.method === "HEAD" ? null : body as Uint8Array<ArrayBuffer>, { headers: { "content-type": type, "content-length": String(body.length) } });
  } });
  const listing = await listAttachmentLinks([page], uid, key, AbortSignal.timeout(5000), io());
  const photos = listing.files.filter(file => file.photo);
  assert.deepEqual(photos.map(file => [file.name, file.size, file.selected]), [["01-hero.webp", 70_000, true], ["02-g1.png", 80_000, true], ["03-g2.png", 80_000, true]]);
  assert.ok(listing.folders.some(folder => folder.name === "პროექტის ფოტოები (გვერდიდან)"));
  const selection = selectGoogleFiles([photos[0].ticket], uid, key);
  const original = await downloadLinkFile(await downloadGoogleFile(selection.ticket, photos[0].id, uid, key, AbortSignal.timeout(5000), io()), photos[0], AbortSignal.timeout(5000), () => {});
  assert.equal(original.size, 70_000);
  const changed = { ...files, "/hero.webp": ["image/webp", webp.slice(0, 65_000)] as [string, Uint8Array] };
  await assert.rejects(async () => { const response = await downloadGoogleFile(selection.ticket, photos[0].id, uid, key, AbortSignal.timeout(5000), io("104.21.80.1", changed)); await downloadLinkFile(response, photos[0], AbortSignal.timeout(5000), () => {}); });
  // A private address drops the photos, never the page text.
  const closed = await listAttachmentLinks([page], uid, key, AbortSignal.timeout(5000), io("10.0.0.1"));
  assert.equal(closed.files.filter(file => file.photo).length, 0); assert.ok(closed.files.some(file => /\.txt$/.test(file.name)));
});
