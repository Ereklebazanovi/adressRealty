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
 * Document-level copy. The <head> is rendered on the server before a visitor
 * picks a language, so it is emitted in the default locale; per-locale
 * metadata arrives with URL-level localization (/az, /tr, …) in Phase II.
 */
export const siteMeta: { title: Localized; description: Localized } = {
  title: {
    az: "Address Realty — Gürcüstanda eksklüziv daşınmaz əmlak və investisiya",
    tr: "Address Realty — Gürcistan'da ayrıcalıklı gayrimenkul ve yatırım",
    en: "Address Realty — Exclusive Real Estate & Investment in Georgia",
    ka: "Address Realty — ელიტური უძრავი ქონება და ინვესტიცია საქართველოში",
    ru: "Address Realty — эксклюзивная недвижимость и инвестиции в Грузии",
  },
  description: {
    az: "Butik investisiya agentliyi. Tbilisi və Batumidə seçilmiş elit layihələr, alıcı üçün 0% komissiya, developerlərdən birbaşa qiymətlər və tam hüquqi dəstək.",
    tr: "Butik yatırım ajansı. Tiflis ve Batum'da seçilmiş elit projeler, alıcı için %0 komisyon, geliştiricilerden doğrudan fiyatlar ve eksiksiz hukuki destek.",
    en: "A boutique investment agency. Curated elite projects in Tbilisi and Batumi, 0% buyer commission, direct developer pricing and full legal support.",
    ka: "ბუტიკური საინვესტიციო სააგენტო. შერჩეული ელიტური პროექტები თბილისსა და ბათუმში, 0% საკომისიო მყიდველისთვის, პირდაპირი ფასები დეველოპერებისგან და სრული იურიდიული მხარდაჭერა.",
    ru: "Бутиковое инвестиционное агентство. Отобранные элитные проекты в Тбилиси и Батуми, 0% комиссии для покупателя, прямые цены от застройщиков и полная юридическая поддержка.",
  },
};
