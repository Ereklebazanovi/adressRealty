import "server-only";
import { LINK_COPY, PAGE_TEXT_BYTES } from "../assistant-links";
import { LinkError } from "./link-transport";
import type { ProjectPage } from "./project-pages";

/** Publisher adapters supply evidence, never board writes. A shared envelope
 * keeps source labels and discounts beside the ordinary apartment columns,
 * preserves identifiers verbatim and refuses a partial/malformed catalogue. */
export type CatalogueUnit = {
  number: string; block: string; floor: number; area: number; plan: string;
  price: number | null; discount: number | null; perSqm: number | null;
  status: "available" | "reserved" | "sold" | "unavailable"; sourceStatus: string;
  sourceBlock?: string;
};
export const catalogueFailure = () => new LinkError(LINK_COPY.catalogue);
export function objectOf(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw catalogueFailure();
  return value as Record<string, unknown>;
}
export function arrayOf(value: unknown, cap = 4000): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length > cap) throw catalogueFailure();
  return value.map(objectOf);
}
export function sourceText(value: unknown, max = 200): string {
  if (typeof value !== "string" && typeof value !== "number") throw catalogueFailure();
  const text = String(value).trim();
  if (!text || text.length > max || /[\u0000-\u001f\u007f]/.test(text)) throw catalogueFailure();
  return text;
}
export function sourceNumber(value: unknown, optional = false): number | null {
  if (optional && (value === null || value === undefined || value === "" || value === 0 || value === "0")) return null;
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value))) throw catalogueFailure();
  const n = Number(value); if (!Number.isFinite(n) || n < 0 || n > 1_000_000_000) throw catalogueFailure();
  return n;
}
export function sourceStatus(value: unknown): CatalogueUnit["status"] {
  const status = sourceText(value, 60).toLowerCase();
  // active is Alliance's published-for-sale vocabulary. Inactive/closed and
  // arbitrary numeric codes deliberately have no guessed equivalent.
  const known: Record<string, CatalogueUnit["status"]> = { active: "available", available: "available", reserved: "reserved", sold: "sold", unavailable: "unavailable", "not available": "unavailable" };
  if (!Object.hasOwn(known, status)) throw catalogueFailure();
  return known[status];
}
function csvCell(value: string | number | null) {
  if (typeof value === "string" && /^[=+@\t\r]|^-(?!\d)/.test(value)) throw catalogueFailure();
  return '"' + String(value ?? "").replace(/"/g, '""') + '"';
}
export function catalogueTable(name: string, source: string, units: CatalogueUnit[], notes: string[]): ProjectPage {
  if (!units.length || units.length > 1500) throw catalogueFailure();
  const counts = { available: 0, reserved: 0, sold: 0, unavailable: 0 }, identities = new Set<string>();
  const rows: (string | number | null)[][] = [["number", "block", "floor", "total area m2 including balcony", "total price USD", "discount total price USD", "price per m2 USD", "layout", "status", "source status", "source displayed block"]];
  for (const unit of units) {
    const id = JSON.stringify([unit.block, unit.number]);
    if (identities.has(id) || !Number.isInteger(unit.floor) || unit.floor < -20 || unit.floor > 300 || unit.area <= 0 || unit.area > 100_000) throw catalogueFailure();
    identities.add(id); counts[unit.status]++;
    rows.push([unit.number, unit.block, unit.floor, unit.area, unit.price, unit.discount, unit.perSqm, unit.plan, unit.status, unit.sourceStatus, unit.sourceBlock ?? unit.block]);
  }
  const text = ["Source: " + source, "Apartment statuses: " + JSON.stringify(counts),
    "All apartments returned by this public source are included. The office decides which to propose. Omitted apartments never prove a sale; preserve existing rows by default.",
    "Prices are USD apartment totals. An absent price means unknown, never zero. A separate discount column preserves the publisher's offer without inventing or changing the regular total.",
    "This is apartment-table evidence only. No photo, drawing number, parking count or publication is confirmed by this attachment.", ...notes].join("\n");
  const csv = rows.map(row => row.map(csvCell).join(",")).join("\r\n");
  if (Buffer.byteLength(csv) > PAGE_TEXT_BYTES || Buffer.byteLength(text) > PAGE_TEXT_BYTES) throw catalogueFailure();
  return { name, files: [{ name: name + " - apartments.csv", mime: "text/csv", text: csv }, { name: name + " - source.txt", mime: "text/plain", text }], drawings: [] };
}
