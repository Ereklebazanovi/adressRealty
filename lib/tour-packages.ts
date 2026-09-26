import { locales, sourceLocale, type Locale, type Localized } from "./i18n";
import { parseLocalizedText } from "./pages";

/**
 * Tour packages - `tourPackages/{id}`, edited in the panel (2026-09-27).
 *
 * The tour is sold as packages whose contents and prices change with the
 * partner who runs them, so each is data: a name, a one-line summary, what
 * is included, how many days, and a price in dollars or none at all ("on
 * request"). Nothing about packages is in the repo - there is no default
 * package - so an empty collection is simply the tour page as it was before
 * packages existed.
 *
 * Paid offline, by the same bank-details PDF as VIP (`files/bank-details`):
 * no checkout.
 */

export type TourPackage = {
  id: string;
  name: Localized;
  summary: Localized;
  includes: Localized[];
  days: number;
  /** Null is "price on request". */
  priceUsd: number | null;
  order: number;
  active: boolean;
};

export const TOUR_PACKAGE_LIMITS = {
  name: 120,
  summary: 240,
  include: 160,
  maxIncludes: 20,
  maxDays: 60,
  maxPriceUsd: 10_000_000,
} as const;

export const TOUR_PACKAGE_ID_PATTERN = /^[A-Za-z0-9]{1,40}$/;

const EMPTY: Localized = { az: "", tr: "", en: "", ka: "", ru: "" };

/**
 * One stored package, or `null` when it cannot be shown: no name in the
 * source language, or no sensible length. A price that is not a positive
 * number reads as "on request" rather than as zero - a package advertised
 * at $0 is worse than one that says to ask.
 */
export function parseTourPackage(id: string, data: unknown): TourPackage | null {
  if (!TOUR_PACKAGE_ID_PATTERN.test(id)) return null;
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  const name = parseLocalizedText(raw.name, EMPTY, TOUR_PACKAGE_LIMITS.name);
  if (!name[sourceLocale]) return null;

  const days = typeof raw.days === "number" ? Math.round(raw.days) : 0;
  if (days < 1 || days > TOUR_PACKAGE_LIMITS.maxDays) return null;

  const includes: Localized[] = [];
  for (const entry of Array.isArray(raw.includes) ? raw.includes : []) {
    const item = parseLocalizedText(entry, EMPTY, TOUR_PACKAGE_LIMITS.include);
    if (item[sourceLocale]) includes.push(item);
    if (includes.length === TOUR_PACKAGE_LIMITS.maxIncludes) break;
  }

  const price = raw.priceUsd;
  return {
    id,
    name,
    summary: parseLocalizedText(raw.summary, EMPTY, TOUR_PACKAGE_LIMITS.summary),
    includes,
    days,
    priceUsd:
      typeof price === "number" &&
      Number.isFinite(price) &&
      price > 0 &&
      price < TOUR_PACKAGE_LIMITS.maxPriceUsd
        ? Math.round(price)
        : null,
    order: typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : 0,
    active: raw.active === true,
  };
}

/** What the tour page shows: the active packages, in the panel's order. */
export function visiblePackages(packages: readonly TourPackage[]): TourPackage[] {
  return packages
    .filter((entry) => entry.active)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * "3 days", in each language's own grammar.
 *
 * Georgian, Azerbaijani and Turkish keep the noun singular after a number
 * (the dictionary already relies on this, `dict.card`), so only English and
 * Russian need the count to choose the word - Russian three ways, which is
 * what `Intl.PluralRules` is for.
 */
const DAY_WORDS: Record<Locale, Partial<Record<Intl.LDMLPluralRule, string>>> = {
  az: { other: "gün" },
  tr: { other: "gün" },
  en: { one: "day", other: "days" },
  ka: { other: "დღე" },
  ru: { one: "день", few: "дня", many: "дней", other: "дня" },
};

export function daysLabel(days: number, locale: Locale): string {
  const words = DAY_WORDS[locale];
  const rule = new Intl.PluralRules(locale === "ka" ? "ka" : locale).select(days);
  return `${days} ${words[rule] ?? words.other}`;
}

/** Every locale present, for a package the panel is about to write. */
export function blankLocalized(): Localized {
  return Object.fromEntries(locales.map((locale) => [locale, ""])) as Localized;
}
