import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { attachmentLinksIn, LINK_COPY, parseCatalogueLink } from "../lib/assistant-links";
import { allianceTable, readAlliancePage } from "../lib/assistant/alliance-pages";
import { parseOktoFloor, parseOktoPage, readOktoPage } from "../lib/assistant/okto-pages";
import { catalogueTable, sourceStatus } from "../lib/assistant/catalogue-table";
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile, type GoogleIO } from "../lib/assistant/google-links";
import { prepareDroppedFile } from "../lib/assistant-client";

/** Recorded public response excerpts, 2026-10-16. Tests never touch a network,
 * model or office store. Source fields survive; cosmetic geometry/chrome does
 * not belong in fixtures. The misleading OKTO A label is intentionally kept. */
const alliance = JSON.parse(readFileSync(new URL("./fixtures/catalogues/alliance-highline.json", import.meta.url), "utf8"));
const okto = JSON.parse(readFileSync(new URL("./fixtures/catalogues/okto-17.json", import.meta.url), "utf8")) as { pages: { url: string; html: string }[]; floors: { url: string; html: string }[] };
const aURL = "https://alliance.ge/ge/projects/alliance-highline/apartments", oURL = "https://oktogroup.ge/en/project/17/plan";
function fixture(options: { alliance?: typeof alliance; edit?: (url: URL, text: string) => string; address?: string; response?: (url: URL) => Response | null; repeat?: boolean } = {}) {
  const data = options.alliance ?? structuredClone(alliance), calls: { url: string; init: RequestInit }[] = [];
  const io: GoogleIO = { resolve: async () => [{ address: options.address ?? "104.21.80.1" }], fetch: async (input, init = {}) => {
    const url = new URL(String(input)); calls.push({ url: url.href, init });
    assert.equal(init.credentials, "omit"); assert.equal(init.redirect, "manual"); assert.equal(init.cache, "no-store");
    const headers = new Headers(init.headers); for (const name of ["authorization", "cookie", "x-xsrf-token", "x-goog-api-key"]) assert.equal(headers.has(name), false);
    const overridden = options.response?.(url); if (overridden) return overridden;
    let text: string, type: string;
    if (url.hostname === "alliance.ge") {
      assert.equal(init.method, "POST"); assert.equal(headers.get("content-type"), "application/json"); assert.equal(headers.get("lang"), "en");
      const body = JSON.parse(init.body as string), action = url.pathname.split("/").at(-1);
      const response = action === "getProjects" ? [data.project] : action === "getBlocks" ? data.blocks : action === "getTypes" ? data.types : action === "getFlats" ? body.pageNumber === 1 || options.repeat ? data.flats : [] : null;
      assert.ok(response); text = JSON.stringify(response); type = "application/json";
    } else {
      assert.equal(url.hostname, "oktogroup.ge"); assert.equal(init.method, "GET");
      const found = [...okto.pages, ...okto.floors].find(row => row.url === url.href); assert.ok(found, "Unknown source " + url.href);
      text = found.html; type = "text/html";
    }
    return new Response(options.edit?.(url, text) ?? text, { headers: { "content-type": type } });
  } };
  return { io, calls, data };
}
async function rowsOf(text: string) {
  const parts = await prepareDroppedFile(new File([text], "apartments.csv", { type: "text/csv" }), () => {});
  return parts.flatMap(p => JSON.parse(p.part.data).sheets.flatMap((s: { rows: { cells: string[] }[] }) => s.rows.map(r => r.cells))) as string[][];
}
test("only exact HTTPS Alliance/OKTO project routes select structured adapters", () => {
  for (const url of [aURL, "https://www.alliance.ge/en/projects/alliance-highline", aURL + "?block=29", oURL, "https://oktogroup.ge/project/17", oURL + "?page=26"]) assert.ok(parseCatalogueLink(url));
  for (const url of ["http://alliance.ge/en/projects/x", "https://user@alliance.ge/en/projects/x", "https://alliance.ge:444/en/projects/x", "https://alliance.ge.evil.test/en/projects/x", "https://oktogroup.ge/source/api", "https://oktogroup.ge/project/17/plan/floor/11", "https://alliance.ge/source/api/view/dev/getFlats"]) assert.equal(parseCatalogueLink(url), null);
  assert.deepEqual(attachmentLinksIn(aURL + " " + oURL), [aURL, oURL]);
});
test("recorded Alliance joins exact project/block/type ids and preserves USD totals", async () => {
  const page = allianceTable(alliance.project, alliance.blocks, alliance.types, alliance.flats, aURL), rows = await rowsOf(page.files[0].text);
  assert.equal(rows.length, 51); assert.deepEqual(rows[1].slice(0, 5), ["304", "C", "3", "39.75", "268312"]);
  assert.ok(rows.slice(1).every(row => row[8] === "available" && row[9] === "active"));
  assert.match(page.files[1].text, /No currency conversion/); assert.match(page.files[1].text, /one-dollar rounding/);
  const f = fixture(), read = await readAlliancePage(aURL + "?block=evil&type=other", AbortSignal.timeout(5000), f.io);
  assert.equal(read.files[0].text, page.files[0].text); assert.equal(f.calls.filter(c => c.url.endsWith("getFlats")).length, 2);
  assert.ok(f.calls.every(c => !c.url.includes("getapikey")));
  const body = JSON.parse(f.calls.find(c => c.url.endsWith("getFlats"))!.init.body as string); assert.deepEqual(body.blockId, []); assert.equal(body.projectId, 20);
});
test("source statuses, leading-zero numbers, discounts and unknown prices remain distinct", async () => {
  const data = structuredClone(alliance); data.flats = data.flats.slice(0, 4);
  data.flats.forEach((f: Record<string, unknown>, i: number) => { f.status = ["active", "reserved", "sold", "not available"][i]; });
  data.flats[0].title = "003"; data.flats[0].discount_price = 250000; data.flats[1].price = 0;
  const rows = await rowsOf(allianceTable(data.project, data.blocks, data.types, data.flats, aURL).files[0].text);
  assert.equal(rows[1][0], "003"); assert.equal(rows[1][4], "268312"); assert.equal(rows[1][5], "250000"); assert.equal(rows[2][4], null);
  assert.deepEqual(rows.slice(1).map(r => r[8]), ["available", "reserved", "sold", "unavailable"]);
  for (const status of ["inactive", "grey", "closed", 3, "__proto__"]) assert.throws(() => sourceStatus(status));
});
test("malformed/cross-project/duplicate Alliance rows refuse the whole catalogue", () => {
  for (const patch of [{ type_id: 999999 }, { project_id: 15 }, { block_id: 2 }, { floor: 3.5 }, { area: 999 }, { price: -1 }, { status: "inactive" }, { title: "=HYPERLINK(x)" }]) {
    const data = structuredClone(alliance); Object.assign(data.flats[0], patch);
    assert.throws(() => allianceTable(data.project, data.blocks, data.types, data.flats, aURL), { message: LINK_COPY.catalogue });
  }
  const duplicate = structuredClone(alliance); duplicate.flats.push(duplicate.flats[0]); assert.throws(() => allianceTable(duplicate.project, duplicate.blocks, duplicate.types, duplicate.flats, aURL));
});
test("recorded OKTO reads all 26 pages and 27 floors, resolving misleading A labels by stable apartment id", async () => {
  const f = fixture(), page = await readOktoPage(oURL + "?page=2&block=A", AbortSignal.timeout(10000), f.io), rows = await rowsOf(page.files[0].text);
  assert.equal(rows.length, 465); assert.ok(rows.slice(1).every(r => r[8] === "available" && r[9] === "0 (Available)"));
  assert.ok(rows.slice(1).every(r => r[4] === null && r[5] === null));
  assert.ok(rows.some(r => r[1] === "B" && r[10] === "A"));
  assert.equal(f.calls.filter(c => c.url.includes("?page=")).length, 26); assert.equal(f.calls.filter(c => c.url.includes("/floor/")).length, 27);
  assert.match(page.files[1].text, /No USD price/); assert.match(page.files[1].text, /preserves the original card label/);
  const parsed = parseOktoPage(okto.pages[0].html, oURL); assert.equal(parsed.units.length, 18); assert.equal(parsed.pages, 26);
  const floor = parseOktoFloor(okto.floors.find(f => f.url.endsWith("/17/plan/floor/11"))!.html);
  assert.equal(floor.get("1101")?.status, "available"); assert.equal(floor.get("1102")?.status, "sold");
  assert.equal(floor.get("1101")?.apartmentId, "6542");
});
test("OKTO uses explicit status codes, never check icons, colours or missing rows", () => {
  const floor = '<svg><polygon class="flat-poly" data-flat="001" data-area="40" data-status="2"></polygon></svg>';
  assert.equal(parseOktoFloor(floor).get("001")?.status, "reserved");
  for (const text of [floor.replace(' data-status="2"', ''), floor.replace('data-status="2"', 'data-status="3"'), floor.replace('data-area="40"', 'data-area="oops"')]) assert.throws(() => parseOktoFloor(text));
});
test("missing/repeated/changed OKTO pages, unsafe pagination and false floor evidence fail closed", async () => {
  const mutations: ((url: URL, text: string) => string)[] = [
    (url, text) => url.searchParams.get("page") === "2" ? okto.pages[0].html : text,
    (url, text) => url.searchParams.get("page") === "1" ? text.replaceAll('?page=26', '?page=999') : text,
    (url, text) => url.searchParams.get("page") === "1" ? text.replace('href="https://oktogroup.ge/en/project/17/plan?page=2"', 'href="https://127.0.0.1/x?page=2"') : text,
    (url, text) => url.pathname.endsWith('/floor/11') ? text.replace('data-status="0"', 'data-status="1"') : text,
    (url, text) => url.pathname.endsWith('/floor/11') ? text.replace('data-area="56.7"', 'data-area="60"') : text,
    (url, text) => url.pathname.endsWith('/floor/11') ? text.replace('/apartment/6542', '/apartment/999999') : text,
  ];
  for (const edit of mutations) await assert.rejects(() => readOktoPage(oURL, AbortSignal.timeout(10000), fixture({ edit }).io), { message: LINK_COPY.catalogue });
  const missing = fixture({ response: url => url.searchParams.get("page") === "5" ? new Response("missing", { status: 404 }) : null });
  await assert.rejects(() => readOktoPage(oURL, AbortSignal.timeout(5000), missing.io), { message: LINK_COPY.catalogue });
});
test("both readers retain private-DNS, redirect, MIME and response caps with plain office refusals", async () => {
  for (const [url, read] of [[aURL, readAlliancePage], [oURL, readOktoPage]] as const) {
    const privateIO = fixture({ address: "169.254.169.254" }); await assert.rejects(() => read(url, AbortSignal.timeout(5000), privateIO.io), { message: LINK_COPY.catalogue }); assert.equal(privateIO.calls.length, 0);
    for (const response of [() => new Response(null, { status: 302, headers: { location: "https://127.0.0.1/x" } }), () => new Response("{}", { headers: { "content-type": "application/octet-stream" } }), () => new Response("{}", { headers: { "content-type": url === aURL ? "application/json" : "text/html", "content-length": "9000000" } })]) await assert.rejects(() => read(url, AbortSignal.timeout(5000), fixture({ response }).io), { message: LINK_COPY.catalogue });
  }
  await assert.rejects(() => readAlliancePage(aURL, AbortSignal.timeout(5000), fixture({ repeat: true }).io), { message: LINK_COPY.catalogue });
  assert.throws(() => catalogueTable("Too large", aURL, Array(1501).fill({}), []));
});
test("both adapters remain ordinary owner-sealed and regenerated hash-checked attachments", async () => {
  const f = fixture(), uid = "office", key = "isolated-catalogue-ticket";
  const listing = await listAttachmentLinks([aURL, oURL], uid, key, AbortSignal.timeout(10000), f.io); assert.equal(listing.files.length, 4);
  assert.ok(listing.files.every(file => file.selected && !file.disabled));
  assert.throws(() => selectGoogleFiles(listing.files.map(f => f.ticket), "other", key));
  assert.throws(() => selectGoogleFiles(listing.files.map(f => f.ticket), uid, key, Date.now() + 700000));
  const selection = selectGoogleFiles(listing.files.map(f => f.ticket), uid, key);
  for (const file of listing.files) assert.ok((await (await downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(10000), f.io)).text()).length > 100);
  f.data.flats[0].price++;
  const csv = listing.files.find(f => f.name.startsWith("Alliance") && f.name.endsWith(".csv"))!;
  await assert.rejects(() => downloadGoogleFile(selection.ticket, csv.id, uid, key, AbortSignal.timeout(5000), f.io), { message: LINK_COPY.changed });
});
