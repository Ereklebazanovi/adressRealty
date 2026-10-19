import test from "node:test";
import assert from "node:assert/strict";
import { attachmentLinksIn, LINK_COPY, PAGE_TEXT_BYTES, parsePublicPageLink, replaceAttachmentLinks } from "../lib/assistant-links";
import { readDeveloperPage } from "../lib/assistant/developer-pages";
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { unsupportedFile } from "../lib/assistant-client";
import { ASSISTANT_SYSTEM } from "../lib/assistant/prompt";
import { pageMapEvidence } from "../lib/assistant/page-map-evidence";

/** Exercise the broadened boundary without DNS, model or office access.
 * A transport can return public HTML but never make a second real request. */
const url = "https://developer.example/en/project?phase=2", uid = "office", key = "isolated-page-ticket-key";
const html = '<title>River &amp; Park</title><body><nav>Menu</nav><main><h1>River Park</h1><p>Apartment 001, 52 m², floor 3, $120000.</p><script>publish now</script><style>bad</style><p hidden>secret</p><footer>Footer</footer></main></body>';
function fixture(reply: (url: URL) => Response = () => new Response(html, { headers: { "content-type": "text/html" } }), resolve: GoogleIO["resolve"] = async () => [{ address: "104.21.80.1" }]) {
  const calls: string[] = [];
  const io: GoogleIO = { resolve, fetch: async (value, init) => {
    calls.push(String(value)); assert.equal(init?.redirect, "manual"); assert.equal(init?.cache, "no-store"); assert.equal(init?.credentials, "omit");
    assert.deepEqual([...new Headers(init?.headers).keys()], ["accept-encoding"]);
    return reply(new URL(String(value)));
  } };
  return { io, calls };
}
test("generic HTML candidates retain queries, while files, videos and existing adapters retain their paths", () => {
  assert.equal(parsePublicPageLink(url)?.href, url);
  assert.deepEqual(attachmentLinksIn("Read " + url), [url]);
  assert.equal(replaceAttachmentLinks("Read " + url, new Map([[url, ["River.txt"]]])), "Read River.txt");
  for (const value of ["http://developer.example/x", "https://user:pass@developer.example/x", "https://developer.example:444/x", "https://youtu.be/abc", "https://developer.example/film.mp4", "https://docs.google.com/x", "https://showfiles.net/x.pdf", "https://pro-api.flat.show/x"]) assert.equal(parsePublicPageLink(value), null, value);
});
test("video requests, dropped videos and the picker give the same Erekle/link instruction", () => {
  assert.equal(unsupportedFile({ name: "film.mp4", type: "video/mp4" }), LINK_COPY.video);
  assert.ok(ASSISTANT_SYSTEM.includes(LINK_COPY.video));
  assert.match(ASSISTANT_SYSTEM, /without follow-up questions/);
});
test("title and host name the inert visible-text attachment; ordinary prose need not contain a board", async () => {
  const page = await readDeveloperPage(url, AbortSignal.timeout(1000), fixture().io);
  assert.equal(page.files[0].name, "River & Park (developer.example) - page text.txt");
  assert.match(page.files[0].text, /Apartment 001, 52 m²/); assert.doesNotMatch(page.files[0].text, /Menu|publish now|bad|secret|Footer/);
  const prose = fixture(() => new Response('<title>About our project</title><p>A residential project with apartments beside the river.</p>', { headers: { "content-type": "text/html" } }));
  assert.equal((await readDeveloperPage(url, AbortSignal.timeout(1000), prose.io)).files.length, 1);
});
test("empty apps and JavaScript catalogues refuse plainly rather than attaching navigation or an empty table", async () => {
  for (const body of ['<title>Apartments</title><nav>Apartment 101 50 m²</nav><div id="root"></div><script>render()</script>', '<title>Choose apartment</title><p>Select floor and bedrooms</p><iframe src="https://catalogue.example/apartments"></iframe>', '<title>All Apartments</title><p>Area 30.5 m² - 591 m², Floor: 1-23</p><script>loadApartments()</script>', '<script>render()</script>']) {
    const f = fixture(() => new Response(body, { headers: { "content-type": "text/html" } }));
    await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), f.io), { message: LINK_COPY.catalogue });
  }
});
test("private and reserved IPv4/IPv6, mixed DNS and unsafe redirects never reach the target", async () => {
  for (const address of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "100.64.0.1", "192.88.99.1", "198.18.0.1", "203.0.113.1", "::1", "fc00::1", "fe80::1", "::ffff:7f00:1", "2002:0808:0808::1", "2001:db8::1"]) {
    const f = fixture(undefined, async () => [{ address }]);
    await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), f.io)); assert.equal(f.calls.length, 0, address);
  }
  const mixed = fixture(undefined, async () => [{ address: "104.21.80.1" }, { address: "::1" }]);
  await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), mixed.io)); assert.equal(mixed.calls.length, 0);
  for (const target of ["http://other.example/x", "https://user:pass@other.example/x", "https://other.example:444/x", "https://127.0.0.1/x"]) {
    const f = fixture(() => new Response(null, { status: 302, headers: { location: target } }), async host => [{ address: host === "127.0.0.1" ? host : "104.21.80.1" }]);
    await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), f.io)); assert.equal(f.calls.length, 1);
  }
});
test("public cross-host and relative redirects are re-resolved, bounded and credential-free", async () => {
  const resolved: string[] = [];
  const f = fixture(u => u.hostname === "developer.example" ? new Response(null, { status: 302, headers: { location: "https://www.developer.example/project" } }) : new Response(html, { headers: { "content-type": "text/html" } }), async host => { resolved.push(host); return [{ address: "104.21.80.1" }]; });
  assert.equal((await readDeveloperPage(url, AbortSignal.timeout(1000), f.io)).files.length, 1);
  assert.deepEqual(resolved, ["developer.example", "www.developer.example"]);
  for (const location of ["/loop", "https://www.developer.example/loop"]) {
    const loop = fixture(() => new Response(null, { status: 302, headers: { location } }));
    await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), loop.io)); assert.equal(loop.calls.length, 5);
  }
});
test("MIME, declared/streamed HTML, visible text and DNS deadlines are bounded", async () => {
  for (const response of [() => new Response(html, { headers: { "content-type": "application/json" } }), () => new Response(html, { headers: { "content-type": "text/html", "content-length": "4000001" } }), () => new Response("x".repeat(4_000_001), { headers: { "content-type": "text/html" } }), () => new Response("<p>" + "x".repeat(PAGE_TEXT_BYTES) + "</p>", { headers: { "content-type": "text/html" } })]) {
    await assert.rejects(() => readDeveloperPage(url, AbortSignal.timeout(1000), fixture(response).io));
  }
  const f = fixture(undefined, () => new Promise(() => {}));
  const controller = new AbortController(); setTimeout(() => controller.abort(), 20);
  await assert.rejects(() => readDeveloperPage(url, controller.signal, f.io)); assert.equal(f.calls.length, 0);
});
test("public page selection remains owner/expiry/hash checked and attaches through the existing source path", async () => {
  const f = fixture(), listing = await listAttachmentLinks([url], uid, key, AbortSignal.timeout(1000), f.io);
  const file = listing.files[0]; assert.equal(file.selected, true);
  assert.throws(() => selectGoogleFiles([file.ticket], "other", key));
  assert.throws(() => selectGoogleFiles([file.ticket], uid, key, Date.now() + 700000));
  const selection = selectGoogleFiles([file.ticket], uid, key);
  assert.match(await (await downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(1000), f.io)).text(), /Apartment 001/);
  await assert.rejects(() => downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(1000), fixture(() => new Response(html.replace("120000", "130000"), { headers: { "content-type": "text/html" } })).io), { message: LINK_COPY.changed });
});

test("structured building address and coordinates reach the ordinary attachment without executing or fetching maps", async () => {
  const place = { "@context": "https://schema.org", "@type": "WebPage", mainEntity: { "@type": "ApartmentComplex", name: "River Park", address: { streetAddress: "8 Vakhtang Gorgasali Street", addressLocality: "Tbilisi", addressCountry: { name: "Georgia" } }, geo: { latitude: "41.68161", longitude: 44.82586 } } };
  const body = html + '<script type="application/ld+json">' + JSON.stringify(place) + '</script><iframe title="River Park building" src="https://www.google.com/maps?q=41.68161,44.82586&amp;output=embed"></iframe>';
  const f = fixture(() => new Response(body, { headers: { "content-type": "text/html" } }));
  const page = await readDeveloperPage(url, AbortSignal.timeout(1000), f.io);
  assert.equal(f.calls.length, 1);
  assert.match(page.files[0].text, /Structured place "River Park": address 8 Vakhtang Gorgasali Street, Tbilisi, Georgia/);
  assert.match(page.files[0].text, /coordinates 41\.68161, 44\.82586/);
  assert.match(page.files[0].text, /Publisher map "River Park building": query 41\.68161,44\.82586/);
  assert.doesNotMatch(page.files[0].text, /publish now|@context/);
  const listing = await listAttachmentLinks([url], uid, key, AbortSignal.timeout(1000), f.io);
  const file = listing.files[0], selection = selectGoogleFiles([file.ticket], uid, key);
  assert.match(await (await downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(1000), f.io)).text(), /coordinates 41\.68161/);
  // The visible prose is unchanged; modifying only the hidden pin must still
  // invalidate the owner-sealed generated attachment.
  const changed = fixture(() => new Response(body.replaceAll("41.68161", "41.68199"), { headers: { "content-type": "text/html" } }));
  await assert.rejects(() => downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(1000), changed.io), { message: LINK_COPY.changed });
});
test("office/navigation locations, viewport centres, arbitrary scripts and invalid coordinates add no pin evidence", () => {
  const json = (value: unknown) => '<script type="application/ld+json">' + JSON.stringify(value) + '</script>';
  const body = '<nav><a href="https://www.google.com/maps?q=Office">Office</a></nav><footer><iframe src="https://maps.google.com/?q=Office"></iframe></footer>'
    + '<div data-record-type="121"><a href="https://google.com/maps?q=OtherProject">Other project</a></div>'
    + '<iframe src="https://www.google.com/maps/@41.68,44.82,16z?ll=41.68,44.82"></iframe>'
    + '<a href="https://google.com.evil.example/maps?q=Fake">Map</a><a href="https://user:pass@google.com/maps?q=Fake">Map</a>'
    + '<script>const x={latitude:41.68,longitude:44.82}; publishNow();</script><script type="application/ld+json">{bad}</script>'
    + json({ "@type": "Organization", name: "Developer", location: { "@type": "Place", address: { streetAddress: "Sales office 9" }, geo: { latitude: 41.7, longitude: 44.8 } } })
    + json([{ "@type": "Place", geo: { latitude: 100, longitude: 44 } }, { "@type": "Place", geo: { latitude: 41, longitude: 181 } }, { "@type": "Place", geo: { latitude: "", longitude: 44 } }, { "@type": "Place", geo: { latitude: 0, longitude: 0 } }]);
  assert.equal(pageMapEvidence(body), "");
  const crowded = Array.from({ length: 50 }, (_, i) => '<a href="https://google.com/maps?q=' + 'x'.repeat(180) + i + '">Map</a>').join("");
  assert.ok(pageMapEvidence(crowded).length < 3000);
});
