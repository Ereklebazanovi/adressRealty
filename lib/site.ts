import type { Metadata } from "next";
import { dict } from "./dictionary";
import { localeMeta, type Locale, type Localized } from "./i18n";

export {
  locales,
  localeMeta,
  defaultLocale,
  isLocale,
  pick,
  formatHandover,
  type Locale,
  type Localized as LocalizedValue,
} from "./i18n";

/**
 * Identity — the values that read the same in every language *and* never
 * change without a deploy.
 *
 * The phone number, WhatsApp line and email used to live here. They moved to
 * `lib/settings.ts`, because an office changes its number without telling
 * anyone and that should not need a developer. Their previous values are the
 * defaults there, so nothing about the rendered site changed. Components read
 * them through `useSettings()`.
 */
export const site = {
  name: "Address Realty",
  domain: "adressrealty.com",
  url: "https://adressrealty.com",
} as const;

/**
 * Site navigation: routes, not fragments.
 *
 * These were `#projects`, `#developers`, `#investment` and `#contact` — four
 * anchors down one page. Three things were wrong with that once the site
 * started carrying advertising. A Meta campaign cannot land on a fragment:
 * every ad pointed at the same URL, so every click was one pageview of the
 * home page and the reports could not tell a tour enquiry from a price
 * enquiry. A fragment is not indexable either, so five languages' worth of
 * catalogue and tour copy had one canonical URL between them. And a visitor
 * who wanted to send the projects page to somebody had no link to send.
 *
 * `href` is locale-relative; the header and footer prefix the active locale.
 *
 * `dict.nav.developers` and `dict.nav.investment` stay in the dictionary
 * though nothing links to them now. Both sections are still on the home page,
 * and the translations should be there if either earns a route of its own.
 */
export const nav: { href: string; label: Localized; accent?: boolean }[] = [
  { href: "/projects", label: dict.nav.projects },
  // Accented because it is the offer with the highest value and the least
  // recognition. The accent was the tour's until 2026-09-27, when VIP became
  // its own product and the tour an ordinary trip - see `dict.nav.tour`.
  { href: "/vip", label: dict.nav.vip, accent: true },
  { href: "/tour", label: dict.nav.tour },
  // Asked for on the 2026-09-26 call. Before Contact, which stays last: it is
  // where every other row of the menu eventually leads.
  // The country, then the agency: a visitor from abroad asks "why here"
  // before "why you". Added 2026-09-27.
  { href: "/why-georgia", label: dict.nav.whyGeorgia },
  { href: "/about", label: dict.nav.about },
  { href: "/contact", label: dict.nav.contact },
];

/**
 * Document-level copy, resolved per locale by each route's `generateMetadata`.
 */
export const siteMeta: { title: Localized; description: Localized } = {
  title: {
    az: "Address Realty - Gürcüstanda yüksək gəlirli əmlak və investisiya",
    tr: "Address Realty - Gürcistan'da yüksek getirili gayrimenkul ve yatırım",
    en: "Address Realty - High-Yield Real Estate & Investment in Georgia",
    ka: "Address Realty - შემოსავლიანი უძრავი ქონება და ინვესტიცია საქართველოში",
    ru: "Address Realty - высокодоходная недвижимость и инвестиции в Грузии",
  },
  description: {
    az: "Premium investisiya agentliyi. Gürcüstanın premium yerləşmələrində seçilmiş layihələr, alıcı üçün 0% komissiya, developerlərdən birbaşa qiymətlər, çevik hissə-hissə ödəniş və tam hüquqi dəstək.",
    tr: "Premium yatırım ajansı. Gürcistan'ın premium konumlarında seçkin projeler, alıcı için %0 komisyon, geliştiricilerden doğrudan fiyatlar, esnek taksit ve eksiksiz hukuki destek.",
    en: "A premium real estate and investment agency. Curated projects across Georgia's premium locations, 0% buyer commission, direct developer pricing, flexible payment plans and full legal support.",
    ka: "პრემიუმ უძრავი ქონების სააგენტო. შერჩეული პროექტები საქართველოს პრემიუმ ლოკაციებზე, 0% საკომისიო მყიდველისთვის, პირდაპირი ფასები დეველოპერებისგან, მოქნილი განვადება და სრული იურიდიული მხარდაჭერა.",
    ru: "Премиальное инвестиционное агентство. Отобранные проекты в премиальных локациях Грузии, 0% комиссии для покупателя, прямые цены от застройщиков, гибкая рассрочка и полное юридическое сопровождение.",
  },
};

/**
 * The headline on the share card — `app/[locale]/opengraph-image.tsx`.
 *
 * Separate from `siteMeta.title` rather than sliced out of it. The two read
 * almost the same, but they answer to different constraints: a `<title>` is
 * truncated by a search engine at roughly sixty characters and carries the
 * brand name, while this is set at 70px on a 1200-wide card and must not run
 * past three lines — and the brand is already drawn above it as the logo.
 * Deriving one from the other would tie a typographic limit to an SEO limit.
 */
export const shareHeadline: Localized = {
  az: "Gürcüstanda yüksək gəlirli əmlak və investisiya",
  tr: "Gürcistan'da yüksek getirili gayrimenkul ve yatırım",
  en: "High-yield real estate and investment in Georgia",
  ka: "შემოსავლიანი უძრავი ქონება და ინვესტიცია საქართველოში",
  ru: "Высокодоходная недвижимость и инвестиции в Грузии",
};

/**
 * What the share card shows, for screen readers and for a preview that does
 * not load images. One string for all five languages - see the note on the
 * `alt` export in `app/[locale]/opengraph-image.tsx`, which reads it from here.
 */
export const shareImageAlt = `${site.name} - premium real estate and investment agency in Georgia, 0% buyer commission`;

/**
 * Every share tag a page needs: Open Graph and the X card, together.
 *
 * Metadata merges shallowly (Next's generate-metadata docs, "Merging"). The
 * layout sets a complete `openGraph` - type, locale, site name, image - and a
 * page that writes its own `openGraph: { title, description, url }` does not
 * add to it, it replaces it. Measured 2026-09-27: /projects, /tour and
 * /contact had no og:image, and every page but the home page had no og:type,
 * og:locale or og:site_name and a `twitter:title` that still read as the home
 * page. A WhatsApp or Facebook preview of an ad's landing page had no
 * picture. So pages call this instead of writing either object by hand;
 * `tests/share.test.ts` fails if one does.
 *
 * `image: "own"` is for a route with an `opengraph-image.tsx` of its own (a
 * project, a selection). It passes no `images` at all, because an explicit
 * array beats the generated card - measured on the project page, where the
 * card was then never referenced. The card reaches `twitter:image` by itself.
 *
 * The title carries the brand, as `<title>` does through the layout's
 * template: "კონტაქტი" alone is a thin headline for a forwarded link.
 */
export function shareMetadata(
  locale: Locale,
  {
    title,
    description,
    url,
    image = "locale",
  }: {
    title: string;
    description: string;
    url: string;
    image?: "locale" | "own";
  },
): Pick<Metadata, "openGraph" | "twitter"> {
  const headline = `${title} · ${site.name}`;
  const images = image === "locale" ? [localeShareImage(locale)] : null;

  return {
    openGraph: {
      type: "website",
      locale: localeMeta[locale].htmlLang,
      siteName: site.name,
      title: headline,
      description,
      url,
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: headline,
      description,
      ...(images ? { images } : {}),
    },
  };
}

/**
 * The locale's share card - `app/[locale]/opengraph-image.tsx` - for a page
 * that has none of its own. The relative URL resolves against the layout's
 * `metadataBase`. Used through `shareMetadata`.
 */
export function localeShareImage(locale: Locale) {
  return {
    url: `/${locale}/opengraph-image`,
    width: 1200,
    height: 630,
    alt: shareImageAlt,
  };
}
