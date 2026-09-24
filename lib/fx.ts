import type { Locale } from "./i18n";

/**
 * Exchange rates from the National Bank of Georgia.
 *
 * The contract promised the lari line "at the National Bank's rate", and
 * until this file it was a number typed into the panel. On 2026-09-25 that
 * number was the default 2.70 while NBG's was 2.6218: three percent out on
 * every lari figure on the site, which is the whole argument for reading it.
 * The panel's rate is still there, as what the site uses when NBG does not
 * answer - see `SiteSettings.usdToGel`.
 *
 * Nothing here fetches; `fx-read.ts` does, on the server. This is the shape
 * and the arithmetic, so the site and the panel share one definition.
 *
 * ## The endpoint, as measured
 *
 * `GET nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/` answers with
 * one day: `[{ date, currencies: [{ code, quantity, rate, ... }] }]`, 42
 * currencies, about 9 KB. Two quirks, both handled in `parseNbgRates`:
 *
 * - `rate` is lari per `quantity` units, and `quantity` is not always one -
 *   RUB is quoted per 100 and AMD per 1000. Divided out here.
 * - The `currencies=` filter returns `[]` unless a `date` is also given, so
 *   the whole list is fetched and filtered on this side instead.
 *
 * NBG sets each day's rate at about 17:00 Tbilisi time, valid from midnight.
 */

/** The currencies the site converts into, besides the lari itself. */
const FOREIGN = ["USD", "AZN", "TRY"] as const;
type Foreign = (typeof FOREIGN)[number];

export type FxRates = {
  /** The day NBG set these rates for, as an ISO string. */
  validFrom: string;
  /**
   * Lari per one unit. USD is always present - every price is quoted in it,
   * so without it nothing converts and the whole answer is discarded. The
   * others are present when NBG listed them.
   */
  gelPer: { USD: number } & Partial<Record<Exclude<Foreign, "USD">, number>>;
};

/** Same bounds as the panel's own rate: outside them it is a bad answer. */
const USD_MIN = 0.5;
const USD_MAX = 20;

/** Read NBG's answer, or `null` if it is not one this code understands. */
export function parseNbgRates(body: unknown): FxRates | null {
  if (!Array.isArray(body)) return null;
  const day = body[0] as { date?: unknown; currencies?: unknown } | undefined;
  if (!day || !Array.isArray(day.currencies)) return null;

  const gelPer: Partial<Record<Foreign, number>> = {};
  for (const entry of day.currencies) {
    if (!entry || typeof entry !== "object") continue;
    const { code, quantity, rate } = entry as Record<string, unknown>;
    if (!FOREIGN.includes(code as Foreign)) continue;
    if (typeof rate !== "number" || !(rate > 0)) continue;
    if (typeof quantity !== "number" || !(quantity > 0)) continue;
    gelPer[code as Foreign] = rate / quantity;
  }

  const usd = gelPer.USD;
  if (!usd || usd < USD_MIN || usd > USD_MAX) return null;

  return {
    validFrom: typeof day.date === "string" ? day.date : "",
    gelPer: { ...gelPer, USD: usd },
  };
}

/* ------------------------------ presenting ------------------------------- */

/** What an estimate beside a dollar price can be written in. */
export type EstimateCurrency = "GEL" | "AZN" | "TRY";

export const CURRENCY_SYMBOL: Record<EstimateCurrency, string> = {
  GEL: "₾",
  AZN: "₼",
  TRY: "₺",
};

/**
 * The currency a reader of each language thinks in, for a personal
 * selection - one message to one person, so it can be written in theirs.
 *
 * Azerbaijani and Turkish map cleanly. Russian does not: the reader may be
 * in Russia, Kazakhstan, Armenia or Ukraine, and guessing one of four is
 * worse than showing the currency the purchase is actually made in. English
 * and Georgian keep the lari for the same reason.
 */
export const READER_CURRENCY: Record<Locale, EstimateCurrency> = {
  az: "AZN",
  tr: "TRY",
  en: "GEL",
  ka: "GEL",
  ru: "GEL",
};

/**
 * A dollar price as an estimate in another currency.
 *
 * Rounded so it reads as the estimate it is, like `gelFromUsd`: to the
 * hundred, and to the thousand once the figure runs to millions - a lira
 * price is about fifty times the dollar one, and "≈ ₺6,932,417" would claim
 * a precision nobody has.
 *
 * `null` when the rate for that currency is missing; the caller falls back to
 * the lari, which is always available.
 */
export function estimateFromUsd(
  usd: number,
  currency: Exclude<EstimateCurrency, "GEL">,
  fx: FxRates,
): number | null {
  const gelPerUnit = fx.gelPer[currency];
  if (!gelPerUnit) return null;
  const amount = (usd * fx.gelPer.USD) / gelPerUnit;
  const step = amount >= 1_000_000 ? 1000 : 100;
  return Math.round(amount / step) * step;
}
