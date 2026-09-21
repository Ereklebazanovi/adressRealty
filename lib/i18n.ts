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

/**
 * Where a visitor with no locale in the URL is sent, and the `x-default`
 * hreflang.
 *
 * Azerbaijani investors are the primary audience, so they land on `az`. This
 * is a fact about who is *reading* the site and it has not changed.
 */
export const defaultLocale: Locale = "az";

/**
 * The language the portfolio is *written* in.
 *
 * A separate constant from `defaultLocale`, because the two answer different
 * questions and the answers are no longer the same. The audience is
 * Azerbaijani; the person filling in the panel is a Georgian broker in a
 * Georgian office. Requiring Azerbaijani of them was requiring the one
 * language they were least able to write, at the very first field on the
 * form.
 *
 * So: `ka` is what the editor requires of every translatable field, what the
 * form opens in, and what `pick()` falls back to when everything else is
 * empty — it is the one language a published project is guaranteed to carry.
 * The other four are drafted by `/api/translate` and corrected by hand.
 */
export const sourceLocale: Locale = "ka";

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
 * Per-locale fallback order, most readable first.
 *
 * Two rules, and they pull in different directions. The first is that a gap
 * should be filled with the language this particular reader is likeliest to
 * cope with: Azerbaijani and Turkish are close enough to stand in for each
 * other, and English stands in for anyone. The second is that the chain must
 * end somewhere non-empty, and `sourceLocale` is the only language a
 * published project is guaranteed to have.
 *
 * So `ka` closes every chain rather than opening it. Putting it first would
 * make the guarantee simpler and the site worse: an Azerbaijani visitor
 * hitting an untranslated field would be shown Mkhedruli, which is not a
 * degraded reading experience but no reading experience at all. Turkish,
 * then English, then Georgian is the order of how much of it they can
 * actually use.
 *
 * In practice the tail is rarely reached now: the panel drafts all five
 * languages in one press. This is the gap between saving and translating.
 */
const fallbackChain: Record<Locale, readonly Locale[]> = {
  az: ["az", "tr", "en", "ka"],
  tr: ["tr", "az", "en", "ka"],
  en: ["en", "ka"],
  // The source language's own chain, as the panel's helper text describes it.
  ka: ["ka", "en", "az"],
  ru: ["ru", "en", "ka"],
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
  // Every chain above already ends in `ka`, so this is reached only for a
  // project with nothing written at all — which cannot be published.
  return field[sourceLocale];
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
