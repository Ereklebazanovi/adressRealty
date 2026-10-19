import type { Handover, Project, ProjectStatus } from "./data";
import { isLocale, pick, type Locale, type Localized } from "./i18n";
import { locationKey } from "./locations";
import type { LeadBudget } from "./leads";
import { SELECTION_ID_PATTERN, newSelectionId } from "./selections";

/**
 * VIP: the closed tier, as the public site shows it and as a member opens it.
 *
 * Two surfaces, and the line between them is the whole design.
 *
 * `/[locale]/vip` is public and indexable. It shows that a collection exists
 * and what kind of thing is in it - where, how far along, roughly how much -
 * as blurred cards, to make the case for membership. It must not become a way
 * to learn which buildings they are.
 *
 * `/[locale]/vip/{id}` is a member's personal link. It shows everything, and
 * like `/s/{id}` the id is the only key: no accounts, no passwords.
 *
 * What "must not" means here, precisely. The VIP projects live in `projects`,
 * which is public-read (see AGENTS.md) - somebody who knows how to call the
 * Firestore REST API with the site's web key can list them, and nothing on
 * the page changes that. What the page itself guarantees is narrower and is
 * enforced here: **only the `VipTeaser` fields leave the server.** No name,
 * developer, slug, exact price or photograph URL reaches the HTML, the RSC
 * payload or any client component, and the photograph arrives already
 * reduced to a few dozen pixels by `/api/vip-cover/[key]`, so no CSS can
 * un-blur it. That is why copy says "not listed on the site", never
 * "confidential".
 */

/* ------------------------------- teasers --------------------------------- */

/**
 * Everything a blurred card knows. Chosen on 2026-09-27: where it is, how far
 * along, when it is handed over, and a price band - enough to want it, not
 * enough to find it.
 *
 * Resolved to one language on the server, so the client never receives the
 * five-language maps either.
 */
export type VipTeaser = {
  /** Null when production has no safe signing secret; the card uses a neutral ground. */
  key: string | null;
  location: string;
  district: string;
  status: ProjectStatus;
  handover: Handover;
  priceBand: LeadBudget | null;
};

/**
 * The band a "from" price falls in - the same five bands a visitor picks on
 * the call-back form, so "$1M-5M" means one thing everywhere on the site.
 */
export function priceBandOf(usd: number): LeadBudget {
  if (usd < 100_000) return "under_100k";
  if (usd < 250_000) return "100k_250k";
  if (usd < 1_000_000) return "250k_1m";
  if (usd < 5_000_000) return "1m_5m";
  return "over_5m";
}

/**
 * The public face of each VIP project, in portfolio order.
 *
 * Built field by field from an explicit list rather than by deleting the
 * sensitive ones from a copy: a field added to `Project` next year is then
 * absent from the teaser until somebody decides it belongs, instead of
 * leaking until somebody notices. `tests/vip.test.ts` pins the key set.
 *
 * `keyOf` is passed in because the key is an HMAC over a server secret
 * (`lib/vip-key.ts`), and this module is also imported by client code.
 */
export function vipTeasersOf(
  projects: readonly Project[],
  locale: Locale,
  keyOf: (slug: string, image: string) => string | null,
): VipTeaser[] {
  return projects
    .filter((project) => project.visibility === "vip")
    .map((project) => ({
      key: keyOf(project.slug, project.image),
      location: pick(project.location, locale),
      district: pick(project.district, locale),
      status: project.status,
      handover: project.handover
        ? { year: project.handover.year, quarter: project.handover.quarter }
        : null,
      priceBand: project.pricesHidden || project.priceUsd <= 0 ? null : priceBandOf(project.priceUsd),
    }));
}

/**
 * How many VIP projects there are and where - for the search card's VIP face,
 * which says that the collection exists without showing any of it.
 */
export function vipSummaryOf(
  projects: readonly Project[],
  locale: Locale,
): { count: number; locations: string[] } {
  const vip = projects.filter((project) => project.visibility === "vip");
  const locations = [
    ...new Set(vip.map((project) => pick(project.location, locale)).filter(Boolean)),
  ];
  return { count: vip.length, locations };
}

/**
 * The same two facts, still in all five languages - for the home page's
 * search card, which is prerendered once per language by a server component
 * that does not resolve names itself. The same place written twice (two
 * Batumi projects) is one place, matched the way the location filter matches
 * it (`locationKey`).
 */
export function vipGlanceOf(projects: readonly Project[]): {
  count: number;
  locations: Localized[];
} {
  const vip = projects.filter((project) => project.visibility === "vip");
  const seen = new Set<string>();
  const locations: Localized[] = [];
  for (const project of vip) {
    const key = locationKey(project.location);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    locations.push(project.location);
  }
  return { count: vip.length, locations };
}

/* ---------------------------- personal links ----------------------------- */

/**
 * A member's personal link to the whole collection: `/[locale]/vip/{id}`.
 *
 * Modelled on a selection (`lib/selections.ts`) and held to the same rules,
 * for the same reason - the page reads it unauthenticated over REST, so the
 * document holds nothing the member would not see on the page: no phone, no
 * email. What it does not hold is a list of projects. The link opens the
 * collection as it is *today*, so a project the office marks VIP tomorrow is
 * on every member's page tomorrow, with nothing to resend.
 */
export type VipAccessDoc = {
  id: string;
  locale: Locale;
  /** How the page greets the member. Empty means the unnamed greeting. */
  recipientName: string;
  contactId: string | null;
  /** The member's personal manager, a `brokers/{id}` (the user, 2026-10-19).
   * Shown on the member's page by name; the WhatsApp button stays the
   * office's number, as every contact route does (lib/brokers.ts). */
  managerId: string | null;
  createdBy: string;
  createdAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
};

/** The same twelve base62 characters as a selection id, minted the same way. */
export const VIP_ACCESS_ID_PATTERN = SELECTION_ID_PATTERN;
export const newVipAccessId = newSelectionId;

export const VIP_ACCESS_LIMITS = { recipientName: 120 } as const;
/** The same shape the `brokers` rule allows for a broker's id. */
export const BROKER_ID_PATTERN = /^[A-Za-z0-9]{1,40}$/;

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function count(value: unknown): number {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0
    ? Math.round(parsed)
    : 0;
}

/** An ISO string from either reader: REST hands back a string, the SDK a `Timestamp`. */
function isoOf(value: unknown): string | null {
  if (typeof value === "string") {
    return Number.isNaN(Date.parse(value)) ? null : value;
  }
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    const date = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

/**
 * Read one untrusted document, or `null` for a link that cannot be honoured:
 * a malformed id or an unknown language. Forgiving about everything else, as
 * `parseSelection` is.
 */
export function parseVipAccess(id: string, data: unknown): VipAccessDoc | null {
  if (!VIP_ACCESS_ID_PATTERN.test(id)) return null;
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  if (typeof raw.locale !== "string" || !isLocale(raw.locale)) return null;

  return {
    id,
    locale: raw.locale,
    recipientName: str(raw.recipientName, VIP_ACCESS_LIMITS.recipientName),
    contactId:
      typeof raw.contactId === "string" && raw.contactId ? raw.contactId : null,
    managerId:
      typeof raw.managerId === "string" && BROKER_ID_PATTERN.test(raw.managerId) ? raw.managerId : null,
    createdBy: str(raw.createdBy, 200),
    createdAt: isoOf(raw.createdAt),
    revokedAt: isoOf(raw.revokedAt),
    viewCount: count(raw.viewCount),
    firstViewedAt: isoOf(raw.firstViewedAt),
    lastViewedAt: isoOf(raw.lastViewedAt),
  };
}

/** The path a member is sent, without the host - the panel adds its own. */
export function vipAccessPath(locale: Locale, id: string): string {
  return `/${locale}/vip/${id}`;
}
