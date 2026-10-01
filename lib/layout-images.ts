import type { AvailabilityUnit } from "./availability";
import type { LayoutImage } from "./data";

/**
 * A drawing or render for the apartment a visitor opened on the board.
 *
 * Before this (2026-09-30) the board showed the picture of the apartment's
 * *type*: every one-bedroom flat of Tbilisi Boulevard, 41 m² or 84 m², showed
 * the same 52 m² render, and the founders noticed the area change while the
 * picture did not. Developers deliver drawings named by area ("42 კვ.მ.png",
 * "85.1.PNG") or by apartment number ("202.JPG"), so a project now keeps a
 * list of pictures, each tied to an area and optionally to a block or to
 * apartment numbers, and the board picks the one that fits.
 *
 * Order of preference: a picture that names this apartment's number; then the
 * closest area within AREA_TOLERANCE, a picture limited to this apartment's
 * block beating one that is not. No match means the type's picture, which the
 * board labels as an example rather than passing off as this apartment.
 */

/**
 * Wide enough for a render named "52" to fit a 52.4 m² flat, narrow enough
 * that a 52 m² drawing does not stand in for a 54 m² one.
 */
export const AREA_TOLERANCE = 1;

/** A generic picture needs to be this much closer to beat a block-specific one. */
const GENERIC_PENALTY = 0.25;

const clean = (value: string) => value.trim().toLowerCase();

/** "202, 302 , 402" -> ["202","302","402"] */
export function numbersOf(value: string): string[] {
  return value.split(/[,;\s]+/).map(clean).filter(Boolean);
}

function blockFits(image: LayoutImage, unit: AvailabilityUnit) {
  return !image.block || clean(unit.block).startsWith(clean(image.block));
}

/**
 * Whether a picture was drawn for this building or these apartments, rather
 * than being one of the developer's general renders matched by area alone.
 * Tbilisi Boulevard's renders folder is named by rounded area and says
 * nothing about the building: its "46 m²" render carries the label B109 and
 * was showing on C-A A412 (the user, 2026-10-01). A render like that is the
 * right size of picture, not this apartment's plan, and the board says so.
 */
export function isOwnDrawing(image: LayoutImage): boolean {
  return Boolean(image.block.trim() || image.number.trim());
}

export function layoutImageFor(unit: AvailabilityUnit, images: readonly LayoutImage[] = []): LayoutImage | null {
  const number = clean(unit.number);
  const named = images.find((image) => blockFits(image, unit) && numbersOf(image.number).includes(number));
  if (named) return named;

  let best: LayoutImage | null = null;
  let bestScore = Infinity;
  for (const image of images) {
    if (image.areaSqm === null || image.number.trim() || !blockFits(image, unit)) continue;
    const difference = Math.abs(image.areaSqm - unit.areaSqm);
    if (difference > AREA_TOLERANCE) continue;
    const score = difference + (image.block ? 0 : GENERIC_PENALTY);
    if (score < bestScore) {
      best = image;
      bestScore = score;
    }
  }
  return best;
}

/**
 * The area a developer put in a file name, or null: "42 კვ.მ.png" -> 42,
 * "67,2.PNG" -> 67.2, "83.6 ერთ საძინებლიანი.PNG" -> 83.6. A name that is only
 * a number above 250 is far likelier an apartment number than an area, so it
 * is not read as one.
 */
export function areaFromFileName(name: string): number | null {
  const stem = name.replace(/\.[a-z0-9]{2,5}$/i, "");
  const match = /(\d+(?:[.,]\d+)?)/.exec(stem);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 5 && value <= 250 ? value : null;
}

const LIMITS = { images: 200, block: 20, number: 200, url: 600 } as const;

/** Stored list, validated field by field like the rest of the project. */
export function parseLayoutImages(value: unknown): LayoutImage[] {
  if (!Array.isArray(value)) return [];
  const out: LayoutImage[] = [];
  for (const entry of value.slice(0, LIMITS.images)) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const image = typeof raw.image === "string" ? raw.image.trim().slice(0, LIMITS.url) : "";
    if (!/^(https:\/\/|\/api\/vip-media\/)/.test(image)) continue;
    const area = typeof raw.areaSqm === "number" && Number.isFinite(raw.areaSqm) && raw.areaSqm > 0 && raw.areaSqm <= 2000
      ? Math.round(raw.areaSqm * 100) / 100
      : null;
    out.push({
      image,
      areaSqm: area,
      block: typeof raw.block === "string" ? raw.block.trim().slice(0, LIMITS.block) : "",
      number: typeof raw.number === "string" ? raw.number.trim().slice(0, LIMITS.number) : "",
    });
  }
  return out;
}
