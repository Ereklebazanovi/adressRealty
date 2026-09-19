import { dict } from "./dictionary";
import type { Localized } from "./i18n";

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

export const nav: { href: string; label: Localized }[] = [
  { href: "#projects", label: dict.nav.projects },
  { href: "#developers", label: dict.nav.developers },
  { href: "#investment", label: dict.nav.investment },
  { href: "#contact", label: dict.nav.contact },
];

/**
 * Document-level copy, resolved per locale by each route's `generateMetadata`.
 */
export const siteMeta: { title: Localized; description: Localized } = {
  title: {
    az: "Address Realty - Gürcüstanda eksklüziv daşınmaz əmlak və investisiya",
    tr: "Address Realty - Gürcistan'da ayrıcalıklı gayrimenkul ve yatırım",
    en: "Address Realty - Exclusive Real Estate & Investment in Georgia",
    ka: "Address Realty - ელიტური უძრავი ქონება და ინვესტიცია საქართველოში",
    ru: "Address Realty - эксклюзивная недвижимость и инвестиции в Грузии",
  },
  description: {
    az: "Premium investisiya agentliyi. Tbilisi və Batumidə seçilmiş elit layihələr, alıcı üçün 0% komissiya, developerlərdən birbaşa qiymətlər və tam hüquqi dəstək.",
    tr: "Premium yatırım ajansı. Tiflis ve Batum'da seçilmiş elit projeler, alıcı için %0 komisyon, geliştiricilerden doğrudan fiyatlar ve eksiksiz hukuki destek.",
    en: "A premium real estate and investment agency. Curated elite projects in Tbilisi and Batumi, 0% buyer commission, direct developer pricing and full legal support.",
    ka: "პრემიუმ უძრავი ქონების სააგენტო. შერჩეული ელიტური პროექტები თბილისსა და ბათუმში, 0% საკომისიო მყიდველისთვის, პირდაპირი ფასები დეველოპერებისგან და სრული იურიდიული მხარდაჭერა.",
    ru: "Премиальное инвестиционное агентство. Отобранные элитные проекты в Тбилиси и Батуми, 0% комиссии для покупателя, прямые цены от застройщиков и полная юридическая поддержка.",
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
  az: "Gürcüstanda eksklüziv əmlak və investisiya",
  tr: "Gürcistan'da ayrıcalıklı gayrimenkul ve yatırım",
  en: "Exclusive real estate and investment in Georgia",
  ka: "ელიტური უძრავი ქონება და ინვესტიცია საქართველოში",
  ru: "Эксклюзивная недвижимость и инвестиции в Грузии",
};
