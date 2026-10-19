import type { Localized } from "./i18n";
import { pick } from "./i18n";

type MapArea = { location: Localized; district: Localized };
const normalized = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A district copied into mapQuery is still a district, not a building pin.
 * Compare all five names so changing the visitor's language cannot change
 * precision. Do not guess whether an unfamiliar street/place is genuine;
 * source evidence is the assistant's responsibility, not a geocoder here. */
export function isAreaMapQuery(query: string, project: MapArea): boolean {
  let remainder = ` ${normalized(query)} `;
  const names = [...Object.values(project.location), ...Object.values(project.district),
    "Georgia", "საქართველო", "Грузия", "Gürcistan", "Gürcüstan", "GE"]
    .map(normalized).filter(Boolean).sort((a, b) => b.length - a.length);
  for (const name of names) remainder = remainder.split(` ${name} `).join(" ");
  return !remainder.trim();
}

export function projectMapLocation(project: MapArea & { mapQuery?: string }) {
  const pin = project.mapQuery?.trim() ?? "";
  return {
    pinned: !!pin && !isAreaMapQuery(pin, project),
    query: pin || `${pick(project.district, "en")}, ${pick(project.location, "en")}, Georgia`,
  };
}
