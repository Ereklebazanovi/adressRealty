import "server-only";
import { parseCatalogueLink } from "../assistant-links";
import { boundedText, ioDefault, publicFetch, type GoogleIO } from "./link-transport";
import { arrayOf, catalogueFailure, catalogueTable, objectOf, sourceNumber, sourceStatus, sourceText, type CatalogueUnit } from "./catalogue-table";

/** Observed in the public browser, 2026-10-16: Alliance's catalogue uses POST
 * read endpoints with JSON bodies. Anonymous requests need neither cookies,
 * XSRF nor a key: getapikey supplies a Google Maps key, not catalogue access.
 * Only these constructed read paths on alliance.ge are used. All hops retain
 * HTTPS/public-DNS/credential-free checks; no script is executed on our server.
 * The UI treats price_m2 as USD and multiplies by its rate for GEL display.
 * Preserve the API's USD totals/discounts, never convert its GEL filter label.
 * Types currently ignore projectIds and return the whole library (6.1 MB), so
 * join by exact type id after validating each apartment's project and block. */
const HOSTS = ["alliance.ge"];
async function readAPI(action: "getProjects" | "getBlocks" | "getTypes" | "getFlats", body: object, signal: AbortSignal, io: GoogleIO, budget: { bytes: number }) {
  const url = new URL("https://alliance.ge/source/api/view/dev/" + action);
  const response = await publicFetch(url, HOSTS, signal, io, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", lang: "en" } });
  const text = await boundedText(response, action === "getTypes" ? 8_000_000 : 2_000_000, ["application/json"]);
  budget.bytes += Buffer.byteLength(text); if (budget.bytes > 16_000_000) throw catalogueFailure();
  return JSON.parse(text);
}
export function allianceTable(project: Record<string, unknown>, blocksInput: unknown, typesInput: unknown, flatsInput: unknown, source: string) {
  const id = sourceNumber(project.id)!, blocks = arrayOf(blocksInput), types = arrayOf(typesInput), flats = arrayOf(flatsInput, 1500);
  const blockMap = new Map<number, Record<string, unknown>>(), typeMap = new Map<number, Record<string, unknown>>();
  for (const block of blocks) { const key = sourceNumber(block.id)!; if (blockMap.has(key) || sourceNumber(block.project_id) !== id) throw catalogueFailure(); blockMap.set(key, block); }
  for (const type of types) { const key = sourceNumber(type.id)!; if (typeMap.has(key)) throw catalogueFailure(); typeMap.set(key, type); }
  const unitIds = new Set<number>();
  const units: CatalogueUnit[] = flats.map(flat => {
    const unitId = sourceNumber(flat.id)!, block = blockMap.get(sourceNumber(flat.block_id)!), type = typeMap.get(sourceNumber(flat.type_id)!);
    if (unitIds.has(unitId) || sourceNumber(flat.project_id) !== id || !block || !type) throw catalogueFailure(); unitIds.add(unitId);
    const area = sourceNumber(flat.area)!, typeArea = sourceNumber(type.area)!;
    if (Math.abs(area - typeArea) > 0.01) throw catalogueFailure();
    return { number: sourceText(flat.title, 20), block: sourceText(block.title, 60), floor: sourceNumber(flat.floor)!, area,
      plan: sourceText(type.title), price: sourceNumber(flat.price, true), discount: sourceNumber(flat.discount_price, true), perSqm: sourceNumber(flat.price_m2, true),
      status: sourceStatus(flat.status), sourceStatus: sourceText(flat.status, 60) };
  });
  return catalogueTable("Alliance - " + sourceText(project.title, 100), source, units, [
    "Publisher vocabulary: active means available. Only apartments published by this endpoint are known; do not mark unlisted historical apartments sold.",
    "Alliance's API price, discount_price and price_m2 are USD. The public interface multiplies its USD figures for GEL display. No currency conversion has been applied here.",
    "Regular totals use the API price field. The website can display floor(price_m2 * area), so a one-dollar rounding difference is possible; never replace a source total by mental arithmetic.",
    "Layout names and areas are joined by type_id; blocks by block_id. Pasted search filters are not applied: this attachment reads the full project's published catalogue.",
  ]);
}
export async function readAlliancePage(value: string, signal: AbortSignal, io = ioDefault) {
  const link = parseCatalogueLink(value); if (!link || link.kind !== "alliance") throw catalogueFailure();
  signal = AbortSignal.any([signal, AbortSignal.timeout(45_000)]);
  const budget = { bytes: 0 };
  try {
    const projects = arrayOf(await readAPI("getProjects", {}, signal, io, budget), 100);
    const matches = projects.filter(p => p.slug === link.id); if (matches.length !== 1) throw catalogueFailure();
    const project = objectOf(matches[0]), id = sourceNumber(project.id)!;
    const [blocks, types] = await Promise.all([readAPI("getBlocks", { projectId: id }, signal, io, budget), readAPI("getTypes", { projectIds: [id], pageCount: 100 }, signal, io, budget)]);
    const flats: Record<string, unknown>[] = [], seen = new Set<number>(); let complete = false;
    for (let page = 1; page <= 32; page++) {
      const rows = arrayOf(await readAPI("getFlats", { projectId: id, typeId: [], blockId: [], floor: [], categoryId: [], orderBy: "asc", orderField: "id", pageNumber: page }, signal, io, budget), 1500);
      if (!rows.length) { complete = true; break; }
      for (const row of rows) { const unitId = sourceNumber(row.id)!; if (seen.has(unitId)) throw catalogueFailure(); seen.add(unitId); flats.push(row); }
      if (flats.length > 1500) throw catalogueFailure();
    }
    if (!complete) throw catalogueFailure();
    return allianceTable(project, blocks, types, flats, "https://alliance.ge/en/projects/" + link.id + "/apartments");
  } catch { throw catalogueFailure(); }
}
