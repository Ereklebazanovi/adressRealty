import type { Localized } from "./i18n";
import { locationKey } from "./locations";
import type { WhyGeorgiaContent, WhyGeorgiaPlace } from "./pages";

/**
 * What "Why Georgia" derives rather than stores: each place's photo when the
 * office has not uploaded one, and each place's way into the catalogue.
 */

/**
 * TEMPORARY PHOTOS (2026-09-27), until the client sends their own.
 *
 * From Unsplash, under its free licence (commercial use, no credit
 * required), served from the host `next.config.ts` already allows for the
 * seed projects. Chosen and looked at one by one, because the portfolio's
 * own covers are generic architecture that shows neither city:
 * - georgia: Gergeti Trinity Church under Mount Kazbek
 * - tbilisi: the city's towers against the mountains at dusk
 * - batumi: the seafront towers along the shore at dusk
 *
 * A photo uploaded in the panel replaces one of these for good.
 */
export const PLACEHOLDER_PHOTOS: Record<WhyGeorgiaPlace, string> = {
  georgia: "https://images.unsplash.com/photo-1563284223-333497472e88",
  tbilisi: "https://images.unsplash.com/photo-1681502000769-44a344808678",
  batumi: "https://images.unsplash.com/photo-1625566360146-918001e76064",
};

export function photoOf(content: WhyGeorgiaContent, place: WhyGeorgiaPlace): string {
  return content[`${place}Image`] || PLACEHOLDER_PHOTOS[place];
}

/**
 * The `?location=` key of each city - the key `locationKey` derives from the
 * Georgian name, so it is the same one the catalogue's filter and every
 * advertisement link already use.
 */
const CITY_KEYS: Record<Exclude<WhyGeorgiaPlace, "georgia">, string> = {
  tbilisi: "tbilisi",
  batumi: "batumi",
};

export type PlaceLink = { href: string; count: number };

/**
 * Where a place's "see the projects" link goes, and how many projects it
 * leads to - or `null` when it would lead to an empty catalogue, which is
 * worse than no link. The count is the published portfolio's own, not a
 * claim: it is what the visitor will find on the other side of the click.
 *
 * Pass only public projects (`readProjects()` without `includeVip`): a VIP
 * project counted here would be a number the catalogue cannot back up.
 */
export function placeLinkOf(
  projects: readonly { location: Localized }[],
  place: WhyGeorgiaPlace,
): PlaceLink | null {
  if (place === "georgia") {
    return projects.length > 0 ? { href: "/projects", count: projects.length } : null;
  }
  const key = CITY_KEYS[place];
  const count = projects.filter((project) => locationKey(project.location) === key).length;
  return count > 0 ? { href: `/projects?location=${key}`, count } : null;
}
