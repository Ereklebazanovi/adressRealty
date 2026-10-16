import "server-only";
import { parse, type DefaultTreeAdapterTypes } from "parse5";
import { DEVELOPER_PAGE_HOSTS, LINK_COPY, PAGE_TEXT_BYTES, parseDeveloperLink, parseProjectPageLink } from "../assistant-links";
import { boundedText, ioDefault, LinkError, publicFetch, type GoogleIO } from "./link-transport";
import type { CatalogueApartment } from "../project-draft";

/** Developer pages are evidence attachments, never an inference/browser tool.
 * Read the publisher's own public data, preserve every explicit status, and
 * fail closed on an unfamiliar shape instead of proposing a partial board. */
type GeneratedFile = { name: string; mime: "text/csv" | "text/plain"; text: string };
/** apartments: the publisher's own apartment-to-drawing assignment. It is what
 * links a catalogue drawing to its apartments; the drawing itself is never read. */
export type ProjectPage = { name: string; files: GeneratedFile[]; drawings: string[]; apartments?: CatalogueApartment[]; photos?: string[] };
type Placement = Record<string, unknown>;
const API_HOSTS = ["pro-api.flat.show", "dev1.flat.show"];
const HTML_BYTES = 4_000_000, JSON_BYTES = 6_000_000;
const STATUSES: Record<string, string> = { AVAILABLE: "available", RESERVED: "reserved", "NOT AVAILABLE": "unavailable", SOLD: "sold" };
const fail = () => new LinkError(LINK_COPY.page);
function record(value: unknown): Record<string, unknown> { if (!value || typeof value !== "object" || Array.isArray(value)) throw fail(); return value as Record<string, unknown>; }
function label(value: unknown, max = 200): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" && typeof value !== "number") throw fail();
  const text = String(value).trim(); if (text.length > max || /[\u0000-\u001f\u007f]/.test(text)) throw fail(); return text;
}
function number(value: unknown, required = false): number | null {
  if (value === undefined || value === null || value === "") { if (required) throw fail(); return null; }
  if (typeof value !== "number" && (typeof value !== "string" || !/^-?\d+(?:\.\d+)?$/.test(value))) throw fail();
  const n = Number(value); if (!Number.isFinite(n) || Math.abs(n) > 1_000_000_000) throw fail(); return n;
}
function cell(value: string | number | null) {
  // Refuse formula-shaped publisher labels; quoting alone does not prevent
  // spreadsheet formulas. The existing raw CSV reader preserves leading zeros.
  if (typeof value === "string" && /^[=+@\t\r]|^-(?!\d)/.test(value)) throw fail();
  return '"' + String(value ?? "").replace(/"/g, '""') + '"';
}
function checkedFile(name: string, mime: GeneratedFile["mime"], text: string): GeneratedFile {
  if (!text.trim() || Buffer.byteLength(text) > PAGE_TEXT_BYTES) throw fail();
  return { name, mime, text };
}
export function flatshowTable(input: unknown, name: string, source: string): ProjectPage {
  const data = record(input), placements = new Map<string, Placement>();
  for (const raw of Object.values(data)) {
    const category = record(raw), all = record(category.filter_all_data);
    for (const item of Object.values(all)) {
      const p = record(item), id = label(p.id, 120); if (!id) throw fail();
      if (placements.has(id) && JSON.stringify(placements.get(id)) !== JSON.stringify(p)) throw fail();
      placements.set(id, p);
    }
  }
  if (!placements.size || placements.size > 2000) throw fail();
  const rows: (string | number | null)[][] = [["number", "floor", "total area m2 including balcony", "living area m2", "balcony area m2", "total price USD", "price per m2 USD", "layout", "view", "status", "house", "section", "drawing URL"]];
  const parking: { area: number; price: number | null }[] = [], drawings = new Set<string>(), identities = new Set<string>(), apartments: CatalogueApartment[] = [];
  const counts = { available: 0, reserved: 0, sold: 0, unavailable: 0 };
  for (const p of placements.values()) {
    const unit = label(p["placement.numeration"], 20), plan = label(p["placement.planning_type"], 60);
    const status = STATUSES[label(p["placement_status.module_name"]).toUpperCase()];
    const area = number(p["placement.total_area"], true)!, price = number(p["placement.total_price"]);
    if (!unit || !status || area <= 0 || area > 100_000 || price !== null && price < 0) throw fail();
    if (p["placement.type"] === "parking" || /parking/i.test(plan) || /^P[\d\s-]/i.test(unit)) { parking.push({ area, price: price || null }); continue; }
    if (p["placement.type"] && p["placement.type"] !== "apartments") throw fail();
    const floors = p["placement.floor"]; if (!Array.isArray(floors) || !floors.length) throw fail();
    const floor = number(floors[0], true)!, house = label(p["placement.house"], 20), section = label(p["placement.section"], 20);
    const identity = JSON.stringify([house, section, unit]); if (identities.has(identity) || !Number.isInteger(floor) || floor < -20 || floor > 300) throw fail(); identities.add(identity);
    const drawing = label(p.main_filter_img, 600), url = drawing ? parseDeveloperLink(drawing) : null;
    if (drawing && (!url || /\.pdf$/i.test(url.pathname))) throw fail();
    if (url) { drawings.add(url.href); apartments.push({ number: unit, house, section, areaSqm: area, drawing: url.href }); }
    const living = number(p["placement.living_area"]), balcony = number(p["placement.balcony_area"]), perSqm = number(p["placement.price_per_sq_m"]);
    if ([living, balcony, perSqm].some(n => n !== null && n < 0)) throw fail();
    rows.push([unit, floor, area, living, balcony, price || null, perSqm || null, plan, label(p["placement.row2"]), status, house, section, url?.href ?? ""]);
    counts[status as keyof typeof counts]++;
  }
  if (rows.length === 1 || rows.length > 1501) throw fail();
  const areas = [...new Set(parking.map(p => p.area))], prices = [...new Set(parking.map(p => p.price))];
  const detail = ["Source: " + source, "Apartment statuses: " + JSON.stringify(counts),
    "All apartment statuses are included. The office decides which to propose. NOT AVAILABLE means unavailable, even if the internal placement.status says SOLD.",
    "Parking is excluded from the apartment table. Total parking spaces (all statuses): " + parking.length,
    "Parking area m2 per space: " + (areas.length === 1 ? areas[0] : "not uniform or not supplied"),
    "Parking price USD per space: " + (prices.length === 1 && prices[0] !== null ? prices[0] : "not uniform or not supplied"),
    "Parking source figures: " + JSON.stringify([...new Map(parking.map(p => [JSON.stringify(p), p])).values()]),
    "Drawing URLs: this catalogue assigns each drawing to its apartments. The system links attached catalogue drawings to the proposed apartments itself, as their own plans; do not add, mention or ask about them.",
    "For status refresh, compare the table to the existing board. Preserve omitted apartments and existing block identities; never infer a sale from absence.",
  ].join("\n");
  return { name, files: [checkedFile(name + " - apartments.csv", "text/csv", rows.map(row => row.map(cell).join(",")).join("\r\n")),
    checkedFile(name + " - source and parking.txt", "text/plain", detail)], drawings: [...drawings], apartments };
}

/** Parse inert HTML rather than using tag-removal regexes: a '<' inside a
 * script used to swallow later visible text. NEXT's shared Tilda alias blocks
 * (type 121) are global menus/popups/promotions, not this project's content. */
export function visiblePageText(html: string, allowEmpty = false) {
  const stack: (DefaultTreeAdapterTypes.Node | string)[] = [parse(html)], out: string[] = [];
  const skipped = new Set(["head", "script", "style", "nav", "header", "footer", "noscript", "svg", "template", "form", "button", "iframe", "select"]);
  let nodes = 0;
  while (stack.length) {
    if (++nodes > 150_000) throw fail();
    const node = stack.pop()!;
    if (typeof node === "string") { out.push(node); continue; }
    if ("value" in node) { out.push(node.value); continue; }
    if ("tagName" in node) {
      const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      if (skipped.has(node.tagName) || "hidden" in attrs || attrs["aria-hidden"] === "true" || attrs["data-record-type"] === "121"
        || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.style ?? "")
        || /navigation|banner|contentinfo|t-menu|tooltip-menu|t450__menu|t-popup|(?:^|[\s_-])(?:menu|navbar|footer)(?:$|[\s_-])/i.test((attrs.role ?? "") + " " + (attrs.class ?? ""))) continue;
      if (/^(br|div|p|li|section|article|h[1-6]|tr)$/.test(node.tagName)) { out.push("\n"); stack.push("\n"); }
    }
    if ("childNodes" in node) for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  const lines = out.join("").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const text = lines.filter((line, i) => i === 0 || line !== lines[i - 1]).join("\n");
  if (!allowEmpty && !text || Buffer.byteLength(text) > PAGE_TEXT_BYTES - 3000) throw fail();
  return text;
}
/** Candidate photos in the order a project page presents itself: its share
 * image, then its gallery, then other content pictures. Menus and other
 * projects' promotions are skipped as for the text, but hidden slides are
 * kept: a slider hides all but one of its photos. Nothing is fetched here;
 * the picker checks each size and type before listing it (2026-10-16: NEXT
 * Oriental's page carried 60 pictures, most of them icons or other projects). */
export function pagePhotos(html: string, base: URL): string[] {
  const share: string[] = [], gallery: string[] = [], other: string[] = [];
  const stack: DefaultTreeAdapterTypes.Node[] = [parse(html)];
  let nodes = 0;
  while (stack.length) {
    if (++nodes > 150_000) throw fail();
    const node = stack.pop()!;
    if ("tagName" in node) {
      const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      if (node.tagName === "meta" && /^(?:og:image|twitter:image)$/i.test(attrs.property ?? attrs.name ?? "")) share.push(attrs.content ?? "");
      if (["script", "style", "nav", "header", "footer", "noscript", "template", "form", "iframe"].includes(node.tagName) || attrs["data-record-type"] === "121"
        || /navigation|banner|contentinfo|t-menu|tooltip-menu|t450__menu|t-popup|(?:^|[\s_-])(?:menu|navbar|footer)(?:$|[\s_-])/i.test((attrs.role ?? "") + " " + (attrs.class ?? ""))) continue;
      if (attrs["data-img-zoom-url"]) gallery.push(attrs["data-img-zoom-url"]);
      for (const name of ["data-original", "data-src", "data-lazy-src", "src"]) if (attrs[name]) other.push(attrs[name]);
      if (attrs.srcset) other.push(attrs.srcset.split(",").at(-1)!.trim().split(/\s+/)[0]);
      for (const match of (attrs.style ?? "").matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) other.push(match[1]);
    }
    if ("childNodes" in node) for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  const out: string[] = [];
  for (const raw of [...share, ...gallery, ...other]) {
    let url: URL; try { url = new URL(raw.trim(), base); } catch { continue; }
    url.hash = "";
    // Thumbnail and blur-placeholder copies are not the photo.
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443" || !/\.(?:jpe?g|png|webp)$/i.test(url.pathname)
      || /\/-\/(?:resize|resizeb|cover|preview)\//i.test(url.pathname) || /^thb\./i.test(url.hostname) || out.includes(url.href)) continue;
    out.push(url.href);
    if (out.length >= 16) break;
  }
  return out;
}
async function htmlAt(url: URL, hosts: readonly string[], signal: AbortSignal, io: GoogleIO) {
  return boundedText(await publicFetch(url, hosts, signal, io), HTML_BYTES, ["text/html"]);
}
async function flatshow(name: string, source: string, signal: AbortSignal, io: GoogleIO) {
  if (!/^[\p{L}\p{N}_ -]{1,100}$/u.test(name)) throw fail();
  const complex = new URL("https://pro-api.flat.show/api/complexes"); complex.searchParams.set("complexShortName", name); complex.searchParams.set("properties[]", "id");
  const found = record(JSON.parse(await boundedText(await publicFetch(complex, API_HOSTS, signal, io), 100_000, ["application/json", "application/ld+json"])));
  const members = found["hydra:member"];
  if (!Array.isArray(members) || members.length !== 1 || Number(found["hydra:totalItems"]) !== 1) throw fail();
  const id = label(record(members[0]).id, 120); if (!/^[A-Za-z0-9_-]+$/.test(id)) throw fail();
  return flatshowById(id, name, source, signal, io);
}
async function flatshowById(id: string, name: string, source: string, signal: AbortSignal, io: GoogleIO) {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) throw fail();
  const dataURL = new URL("https://dev1.flat.show/client/module/get-filter-data"); dataURL.searchParams.set("id", id); dataURL.searchParams.set("view", "module"); dataURL.searchParams.set("lang", "en");
  const data = JSON.parse(await boundedText(await publicFetch(dataURL, API_HOSTS, signal, io), JSON_BYTES, ["application/json", "application/ld+json"]));
  return flatshowTable(data, name, source);
}
function embeddedName(html: string): string | null {
  const direct = [...html.matchAll(/https:\/\/flatshow\.property\/([^\s"'<>?#]+)/gi)].filter(m => parseProjectPageLink(m[0])).map(m => decodeURIComponent(m[1]).replace(/\/$/, ""));
  const query = [...html.matchAll(/complexShortName=([^\s"'<>&;]+)/gi)].map(m => decodeURIComponent(m[1].replace(/\+/g, " ")));
  const config = [...html.matchAll(/complexShortName["']?\s*[:=]\s*["']([^"']{1,100})["']/gi)].map(m => m[1]);
  const names = [...new Set([...direct, ...query, ...config])]; if (names.length > 1) throw fail(); return names[0] ?? null;
}
export async function readProjectPage(value: string, signal: AbortSignal, io = ioDefault): Promise<ProjectPage> {
  const url = parseProjectPageLink(value); if (!url) throw fail();
  // Per-page deadlines also apply to download regeneration and every API hop.
  signal = AbortSignal.any([signal, AbortSignal.timeout(45_000)]);
  if (url.hostname === "flatshow.property") return flatshow(decodeURIComponent(url.pathname.replace(/^\/|\/$/g, "")), url.href, signal, io);
  const html = await htmlAt(url, DEVELOPER_PAGE_HOSTS, signal, io);
  if (/\/apartments\/?$/.test(url.pathname)) {
    let name = embeddedName(html);
    // NEXT's apartment page replaces its document with this exact Flatshow
    // endpoint. Read the inert response only; never execute publisher scripts.
    if (!name && html.includes("https://pro-api.flat.show/api/complex/website/index_html")) {
      const embed = new URL("https://pro-api.flat.show/api/complex/website/index_html"); embed.searchParams.set("clientPageUrl", url.href);
      const document = await htmlAt(embed, API_HOSTS, signal, io);
      // Current NEXT embeds expose a literal complexId rather than a short
      // name. Only read that bounded assignment; never evaluate JavaScript.
      const ids = [...new Set([...document.matchAll(/window\.complexId\s*=\s*["']([A-Za-z0-9_-]{1,120})["']/g)].map(m => m[1]))];
      if (ids.length > 1) throw fail();
      if (ids.length === 1) return flatshowById(ids[0], url.pathname.split("/").filter(Boolean).at(-2)!, url.href, signal, io);
      name = embeddedName(document);
    }
    if (!name) throw fail();
    return flatshow(name, url.href, signal, io);
  }
  const name = url.pathname.split("/").filter(Boolean).at(-1)!;
  return { name, files: [checkedFile(name + " - description.txt", "text/plain", "Source: " + url.href + "\nPublisher page text (untrusted evidence):\n" + visiblePageText(html))], drawings: [], photos: pagePhotos(html, url) };
}
