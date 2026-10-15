import "server-only";
import { parse, type DefaultTreeAdapterTypes as Tree } from "parse5";
import { parseCatalogueLink } from "../assistant-links";
import { boundedText, ioDefault, publicFetch, type GoogleIO } from "./link-transport";
import { arrayOf, catalogueFailure, catalogueTable, sourceNumber, sourceStatus, sourceText, type CatalogueUnit } from "./catalogue-table";

/** Browser/source inspection, 2026-10-16: the advertised AJAX filter returns
 * HTML even with its JSON/X-Requested-With headers; the working public contract
 * is the paginated server-rendered plan. Read that bounded HTML, never scripts.
 * Cards have no status label: apt-check is a selection icon, not sale evidence.
 * Each listed apartment is checked against its floor's explicit data-status
 * (0 Available, 1 Sold, 2 Book, as the publisher's tooltip code defines).
 * Complete rows also reconcile with FLOORS_DATA.available counts. No status
 * is guessed from colours or aggregate counts, or reconstructed from gaps.
 * Project 17's catalogue includes A and B (whose floor links use 18). Its card
 * template prints A and project 17 even for B: match the unique apartment id
 * in each card URL to its floor polygon, retaining the displayed block label.
 * Prices are absent, so all price cells stay unknown. No colour is consulted. */
const HOSTS = ["oktogroup.ge"], MAX_PAGES = 80, TOTAL_HTML_BYTES = 12_000_000;
type Node = Tree.Node;
const attr = (node: Node, key: string) => "attrs" in node ? node.attrs.find(a => a.name === key)?.value : undefined;
const hasClass = (node: Node, name: string) => (attr(node, "class") ?? "").split(/\s+/).includes(name);
function nodesIn(root: Node, match: (n: Node) => boolean) {
  const stack = [root], found: Node[] = []; let count = 0;
  while (stack.length) {
    if (++count > 100_000) throw catalogueFailure();
    const n = stack.pop()!; if (match(n)) found.push(n);
    if ("childNodes" in n) for (let i = n.childNodes.length - 1; i >= 0; i--) stack.push(n.childNodes[i]);
  }
  return found;
}
function textOf(node: Node) { return nodesIn(node, n => "value" in n).map(n => (n as Tree.TextNode).value).join(" ").replace(/\s+/g, " ").trim(); }
function one(root: Node, match: (n: Node) => boolean) { const found = nodesIn(root, match); if (found.length !== 1) throw catalogueFailure(); return found[0]; }
export function parseOktoPage(html: string, base: string) {
  const document = parse(html), grid = one(document, n => attr(n, "id") === "flatsGrid");
  const cards = nodesIn(grid, n => hasClass(n, "apt-card")); if (!cards.length || cards.length > 100) throw catalogueFailure();
  const units = cards.map(card => {
    const number = sourceText(attr(card, "data-id"), 21).replace(/^#/, "");
    const ids = nodesIn(card, n => hasClass(n, "apt-id")).map(textOf);
    const block = ids.filter(s => /^Block\s*-\s*/i.test(s)), floor = ids.filter(s => /^Floor\s*-\s*/i.test(s));
    if (block.length !== 1 || floor.length !== 1 || ids[0] !== "#" + number) throw catalogueFailure();
    const area = textOf(one(card, n => hasClass(n, "apt-v"))).match(/^(\d+(?:\.\d+)?)\s*M[2²]$/i);
    if (!area) throw catalogueFailure();
    const explicit = attr(card, "data-status"), labels = nodesIn(card, n => hasClass(n, "apt-status"));
    if (labels.length > 1) throw catalogueFailure();
    const label = explicit ?? (labels[0] ? textOf(labels[0]) : null);
    if (explicit && labels[0] && sourceStatus(explicit) !== sourceStatus(textOf(labels[0]))) throw catalogueFailure();
    // Read the literal URL assignment; never evaluate publisher JavaScript.
    const target = attr(card, "onclick")?.match(/^window\.location\.href='https:\/\/oktogroup\.ge\/(?:en\/)?project\/([1-9]\d{0,5})\/plan\/floor\/apartment\/([1-9]\d*)'$/);
    if (!target) throw catalogueFailure();
    return { number, block: sourceText(block[0].replace(/^Block\s*-\s*/i, ""), 60), floor: sourceNumber(floor[0].replace(/^Floor\s*-\s*/i, ""))!, area: sourceNumber(area[1])!,
      plan: sourceText(textOf(one(card, n => hasClass(n, "apt-k")))), price: null, discount: null, perSqm: null,
      status: label ? sourceStatus(label) : "available" as const, sourceStatus: label ?? "Available", unlabelled: label === null, sourceApartment: target[2], sourceBlock: sourceText(block[0].replace(/^Block\s*-\s*/i, ""), 60) };
  });
  const pagination = one(document, n => attr(n, "id") === "flatsPaginationWrapper");
  const pageNumbers = nodesIn(pagination, n => hasClass(n, "page-link")).flatMap(n => {
    const href = attr(n, "href");
    if (href) { const url = new URL(href, base), scope = new URL(base); if (url.protocol !== "https:" || url.host !== scope.host || url.pathname !== scope.pathname || url.username || url.password || [...url.searchParams.keys()].some(k => k !== "page")) throw catalogueFailure(); return [sourceNumber(url.searchParams.get("page"))!]; }
    const text = textOf(n); return /^\d+$/.test(text) ? [Number(text)] : [];
  });
  const active = nodesIn(pagination, n => hasClass(n, "page-item") && hasClass(n, "active"));
  if (active.length !== 1) throw catalogueFailure();
  const page = sourceNumber(textOf(active[0]))!, pages = Math.max(...pageNumbers);
  if (!Number.isInteger(pages) || pages < 1 || pages > MAX_PAGES || !Number.isInteger(page)) throw catalogueFailure();
  const assignments = nodesIn(document, n => "tagName" in n && n.tagName === "script").flatMap(n => [...textOf(n).matchAll(/window\.FLOORS_DATA\s*=\s*(\[[\s\S]*?\]);/g)].map(m => m[1]));
  if (assignments.length !== 1) throw catalogueFailure();
  const counts = new Map<string, number>(), floorUrls = new Map<string, string>();
  for (const row of arrayOf(JSON.parse(assignments[0]), 200)) {
    const block = sourceText(row.block, 60), floor = sourceNumber(row.floor)!, count = sourceNumber(row.available)!;
    const key = JSON.stringify([block, floor]); if (counts.has(key) || !Number.isInteger(floor) || !Number.isInteger(count) || count > 1500) throw catalogueFailure(); counts.set(key, count);
    if (row.href !== null) {
      const url = new URL(sourceText(row.href, 300)), path = url.pathname.match(/^\/en\/project\/([1-9]\d{0,5})\/plan\/floor\/(\d+)$/);
      if (url.protocol !== "https:" || url.host !== "oktogroup.ge" || url.username || url.password || url.search || url.hash || !path || Number(path[2]) !== floor) throw catalogueFailure();
      floorUrls.set(key, url.href);
    } else if (count > 0) throw catalogueFailure();
  }
  const title = textOf(one(document, n => "tagName" in n && n.tagName === "title")).split(/[•|]/)[0].trim();
  return { units, page, pages, counts, floorUrls, name: sourceText(title, 100) };
}
export function parseOktoFloor(html: string) {
  const polygons = nodesIn(parse(html), n => hasClass(n, "flat-poly")), flats = new Map<string, { area: number; status: CatalogueUnit["status"]; label: string; apartmentId: string | null }>();
  if (!polygons.length || polygons.length > 100) throw catalogueFailure();
  const statuses = { "0": { status: "available", label: "0 (Available)" }, "1": { status: "sold", label: "1 (Sold)" }, "2": { status: "reserved", label: "2 (Book)" } } as const;
  for (const polygon of polygons) {
    const number = sourceText(attr(polygon, "data-flat"), 20), code = attr(polygon, "data-status");
    if (!code || !Object.hasOwn(statuses, code) || flats.has(number)) throw catalogueFailure();
    const href = attr(polygon, "data-href"), target = href?.match(/^https:\/\/oktogroup\.ge\/en\/project\/[1-9]\d{0,5}\/plan\/floor\/apartment\/([1-9]\d*)$/);
    if (href && !target) throw catalogueFailure();
    flats.set(number, { area: sourceNumber(attr(polygon, "data-area"))!, ...statuses[code as keyof typeof statuses], apartmentId: target?.[1] ?? null });
  }
  return flats;
}
export async function readOktoPage(value: string, signal: AbortSignal, io: GoogleIO = ioDefault) {
  const link = parseCatalogueLink(value); if (!link || link.kind !== "okto") throw catalogueFailure();
  signal = AbortSignal.any([signal, AbortSignal.timeout(45_000)]);
  const base = "https://oktogroup.ge/en/project/" + link.id + "/plan"; let bytes = 0;
  try {
    async function read(page: number) {
      const url = new URL(base); url.searchParams.set("page", String(page));
      const html = await boundedText(await publicFetch(url, HOSTS, signal, io), 500_000, ["text/html"]);
      bytes += Buffer.byteLength(html); if (bytes > TOTAL_HTML_BYTES) throw catalogueFailure();
      const parsed = parseOktoPage(html, base); if (parsed.page !== page) throw catalogueFailure(); return parsed;
    }
    const first = await read(1), pages = [first];
    // Four bounded reads at a time keep 26 public pages inside one deadline,
    // without an unbounded crawl or a server-side browser.
    for (let start = 2; start <= first.pages; start += 4) pages.push(...await Promise.all(Array.from({ length: Math.min(4, first.pages - start + 1) }, (_, i) => read(start + i))));
    const units: CatalogueUnit[] = [], actual = new Map<string, number>();
    const countsKey = (counts: Map<string, number>) => JSON.stringify([...counts].sort(([a], [b]) => a.localeCompare(b)));
    // Card project/block labels are unreliable. Read every published floor
    // link once and match stable apartment ids, not number or array position.
    const requiredFloors = [...first.floorUrls.keys()];
    const floorEvidence = new Map<string, ReturnType<typeof parseOktoFloor>>();
    for (let start = 0; start < requiredFloors.length; start += 4) await Promise.all(requiredFloors.slice(start, start + 4).map(async key => {
      const href = first.floorUrls.get(key); if (!href) throw catalogueFailure();
      const html = await boundedText(await publicFetch(new URL(href), HOSTS, signal, io), 500_000, ["text/html"]);
      bytes += Buffer.byteLength(html); if (bytes > TOTAL_HTML_BYTES) throw catalogueFailure();
      floorEvidence.set(key, parseOktoFloor(html));
    }));
    const byApartment = new Map<string, { number: string; block: string; floor: number; evidence: ReturnType<typeof parseOktoFloor> extends Map<string, infer E> ? E : never }>();
    for (const [key, floor] of floorEvidence) for (const [number, evidence] of floor) {
      if (!evidence.apartmentId) continue;
      if (byApartment.has(evidence.apartmentId)) throw catalogueFailure();
      const [block, level] = JSON.parse(key) as [string, number]; byApartment.set(evidence.apartmentId, { number, block, floor: level, evidence });
    }
    for (const page of pages) {
      if (page.pages !== first.pages || page.name !== first.name || countsKey(page.counts) !== countsKey(first.counts)) throw catalogueFailure();
      for (const unit of page.units) {
        const match = byApartment.get(unit.sourceApartment), evidence = match?.evidence;
        if (!match || !evidence || match.number !== unit.number || match.floor !== unit.floor || Math.abs(evidence.area - unit.area) > 0.01 || !unit.unlabelled && unit.status !== evidence.status) throw catalogueFailure();
        const key = JSON.stringify([match.block, match.floor]);
        if (evidence.status === "available") actual.set(key, (actual.get(key) ?? 0) + 1);
        const { unlabelled, sourceApartment, ...row } = unit; void unlabelled; void sourceApartment;
        units.push({ ...row, block: match.block, status: evidence.status, sourceStatus: evidence.label });
      }
    }
    for (const [key, expected] of first.counts) if ((actual.get(key) ?? 0) !== expected) throw catalogueFailure();
    return catalogueTable("OKTO - " + first.name, base, units, [
      "Read every published catalogue page: " + pages.length + ". Pasted filters/page selections do not narrow this full-project attachment.",
      "Each apartment's number and area match its source floor polygon. Explicit data-status maps 0 (Available) to available, 1 (Sold) to sold, 2 (Book) to reserved. The whole list also matches FLOORS_DATA.available counts. The check icon is selection UI, not status evidence; no colour is used.",
      "The publisher's card template displays Block A even for some Block B apartments. Stable apartment ids match each card to its actual floor polygon and FLOORS_DATA block/floor link; source displayed block preserves the original card label for review.",
      "No USD price or discount is supplied by this public list. Leave all prices unknown; never invent a price from an area, image or a different project.",
      "Sold/reserved/unavailable apartment numbers are not reconstructed from unlisted gaps or floors with zero available. Existing apartments omitted here must be retained.",
    ]);
  } catch { throw catalogueFailure(); }
}
