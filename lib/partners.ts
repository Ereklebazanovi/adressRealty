/**
 * The agency's partners - `partners/{id}`, edited in the panel (2026-09-27):
 * the companies it works with that are not developers - the tour operator,
 * the law firm, the bank. The developers strip still builds itself from the
 * portfolio (`lib/developers.ts`); this is the other half of "who we work
 * with", which no project document can supply.
 *
 * A name (as the company writes it, one script), a logo, a link and a type.
 * Nothing about a partner is invented: the strip is empty - hidden - until
 * the office adds one.
 */

/**
 * What kind of partner, shown under the name in the visitor's language. A
 * closed set, like `Amenity`, because a visitor reads it and it must exist in
 * five languages; mirrored in `firestore.rules`.
 */
export const PARTNER_TYPES = ["tour", "legal", "finance", "management", "other"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export type Partner = {
  id: string;
  name: string;
  /** A Cloudinary URL, or empty: the strip then sets the name as a wordmark. */
  logo: string;
  /** The partner's own site, https only, or empty for none. */
  url: string;
  type: PartnerType;
  order: number;
  active: boolean;
};

export const PARTNER_ID_PATTERN = /^[A-Za-z0-9]{1,40}$/;
export const PARTNER_LIMITS = { name: 80, url: 300, logo: 500 } as const;

function isType(value: unknown): value is PartnerType {
  return typeof value === "string" && (PARTNER_TYPES as readonly string[]).includes(value);
}

/**
 * A link the site will print: https and nothing else. A `javascript:` or
 * plain-http address typed into the panel is dropped rather than rendered.
 */
export function partnerUrlOf(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && trimmed.length <= PARTNER_LIMITS.url ? url.href : "";
  } catch {
    return "";
  }
}

function logoOf(value: unknown): string {
  if (typeof value !== "string") return "";
  // Refused when too long rather than cut: a truncated URL is a broken image.
  return value.length <= PARTNER_LIMITS.logo &&
    /^https:\/\/res\.cloudinary\.com\/[^\s]+\/image\/upload\//.test(value)
    ? value
    : "";
}

/** One stored partner, or `null` without a name. */
export function parsePartner(id: string, data: unknown): Partner | null {
  if (!PARTNER_ID_PATTERN.test(id)) return null;
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, PARTNER_LIMITS.name) : "";
  if (!name) return null;
  return {
    id,
    name,
    logo: logoOf(raw.logo),
    url: partnerUrlOf(raw.url),
    type: isType(raw.type) ? raw.type : "other",
    order: typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : 0,
    active: raw.active === true,
  };
}

/** The active partners, in the panel's order. */
export function visiblePartners(partners: readonly Partner[]): Partner[] {
  return partners
    .filter((partner) => partner.active)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}
