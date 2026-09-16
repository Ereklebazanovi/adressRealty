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

const PHONE_E164 = "995595058686";

/** Values that read the same in every language. */
export const site = {
  name: "Address Realty",
  domain: "adressrealty.com",
  url: "https://adressrealty.com",
  phoneDisplay: "595 05 86 86",
  phoneIntl: "+995 595 05 86 86",
  phoneHref: `tel:+${PHONE_E164}`,
  whatsappBase: `https://wa.me/${PHONE_E164}`,
  email: "info@adressrealty.com",
} as const;

/** Build a wa.me link carrying a message already written in the visitor's language. */
export function whatsappLink(message?: string) {
  return message
    ? `${site.whatsappBase}?text=${encodeURIComponent(message)}`
    : site.whatsappBase;
}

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
