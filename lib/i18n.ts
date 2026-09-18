/**
 * i18n foundation.
 *
 * The content model is deliberately routing-agnostic: every translatable value
 * is a `Localized<T>` map resolved through `pick()`. Today the active locale
 * comes from client state; when URL-level localization (/az, /tr, …) lands per
 * the proposal, only the locale *source* changes — the data layer stays as is.
 */

export const locales = ["az", "tr", "en", "ka", "ru"] as const;

export type Locale = (typeof locales)[number];

/** Azerbaijani investors are the primary audience, so they land on `az`. */
export const defaultLocale: Locale = "az";

export const localeMeta: Record<
  Locale,
  { label: string; endonym: string; htmlLang: string }
> = {
  az: { label: "AZ", endonym: "Azərbaycan", htmlLang: "az" },
  tr: { label: "TR", endonym: "Türkçe", htmlLang: "tr" },
  en: { label: "EN", endonym: "English", htmlLang: "en" },
  ka: { label: "KA", endonym: "ქართული", htmlLang: "ka" },
  ru: { label: "RU", endonym: "Русский", htmlLang: "ru" },
};

/** A value translated into every supported language. */
export type Localized<T = string> = Record<Locale, T>;

/**
 * Per-locale fallback order. Azerbaijani and Turkish are close enough that
 * each is a better stand-in for the other than English, so a gap never
 * renders as an empty node.
 */
const fallbackChain: Record<Locale, readonly Locale[]> = {
  az: ["az", "tr", "en"],
  tr: ["tr", "az", "en"],
  en: ["en", "az"],
  ka: ["ka", "en"],
  ru: ["ru", "en"],
};

function isEmpty(value: unknown) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** Resolve one localized field, walking the fallback chain if it is missing. */
export function pick<T>(field: Localized<T>, locale: Locale): T {
  for (const candidate of fallbackChain[locale]) {
    const value = field[candidate];
    if (!isEmpty(value)) return value;
  }
  return field[defaultLocale];
}

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

const ROMAN = ["", "I", "II", "III", "IV"] as const;

/**
 * Fill `{y}` (year), `{q}` (arabic quarter) and `{r}` (roman quarter) in a
 * localized template. Quarter notation differs per language, so the whole
 * pattern lives in the dictionary rather than being assembled in a component.
 */
export function formatHandover(
  template: string,
  handover: { year: number; quarter: number },
) {
  return template
    .replace("{y}", String(handover.year))
    .replace("{q}", String(handover.quarter))
    .replace("{r}", ROMAN[handover.quarter] ?? String(handover.quarter));
}

/**
 * Swap (or add) the locale segment of a pathname.
 * "/tr/projects/vake-signature" + "ka" -> "/ka/projects/vake-signature"
 */
export function localizePath(pathname: string, locale: Locale) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length > 0 && isLocale(segments[0])) segments[0] = locale;
  else segments.unshift(locale);
  return `/${segments.join("/")}`;
}

/** Absolute URL for a localized route — used for canonical and hreflang tags. */
export function localeUrl(baseUrl: string, locale: Locale, path = "") {
  const suffix = path.replace(/^\/+/, "");
  return `${baseUrl}/${locale}${suffix ? `/${suffix}` : ""}`;
}

/** hreflang map for every supported locale, plus x-default on the fallback. */
export function hreflangAlternates(baseUrl: string, path = "") {
  const languages: Record<string, string> = {};
  for (const code of locales) {
    languages[localeMeta[code].htmlLang] = localeUrl(baseUrl, code, path);
  }
  languages["x-default"] = localeUrl(baseUrl, defaultLocale, path);
  return languages;
}

/**
 * The locale a pathname begins with, or the default when it names none.
 *
 * Used by the 404 page, which has no other way to know: it is reached at the
 * routing level, so it receives no `params` and `proxy.ts` never runs for it.
 * See `components/site/not-found-view.tsx`.
 */
export function localeFromPath(pathname: string | null | undefined): Locale {
  const first = (pathname ?? "").split("/").filter(Boolean)[0];
  return first && isLocale(first) ? first : defaultLocale;
}
