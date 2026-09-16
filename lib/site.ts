/**
 * Single source of truth for everything the client may want to change
 * without touching a component.
 */

const PHONE_E164 = "995595058686";

export const site = {
  name: "Address Realty",
  domain: "adressrealty.com",
  url: "https://adressrealty.com",
  tagline: "Exclusive Real Estate & Investment Portfolio in Georgia",
  taglineKa: "ელიტური უძრავი ქონება და საინვესტიციო პორტფელი საქართველოში",
  description:
    "Address Realty — ბუტიკური საინვესტიციო სააგენტო. შერჩეული ელიტური პროექტები თბილისსა და ბათუმში, 0% საკომისიო მყიდველისთვის, პირდაპირი ფასები დეველოპერებისგან.",
  phoneDisplay: "595 05 86 86",
  phoneIntl: "+995 595 05 86 86",
  phoneHref: `tel:+${PHONE_E164}`,
  whatsapp: `https://wa.me/${PHONE_E164}`,
  whatsappWithText: `https://wa.me/${PHONE_E164}?text=${encodeURIComponent(
    "გამარჯობა! დამაინტერესა Address Realty-ის საინვესტიციო პროექტები.",
  )}`,
  email: "info@adressrealty.com",
  addressKa: "თბილისი, საქართველო",
} as const;

export const nav = [
  { href: "#projects", label: "პროექტები" },
  { href: "#developers", label: "დეველოპერები" },
  { href: "#investment", label: "ინვესტიცია" },
  { href: "#contact", label: "კონტაქტი" },
] as const;

export const locales = [
  { code: "ge", label: "GE" },
  { code: "en", label: "EN" },
  { code: "ru", label: "RU" },
] as const;

export type LocaleCode = (typeof locales)[number]["code"];
