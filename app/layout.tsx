import type { Metadata, Viewport } from "next";
import {
  Inter,
  Noto_Sans_Georgian,
  Noto_Serif_Georgian,
  Playfair_Display,
} from "next/font/google";
import { defaultLocale, localeMeta, pick } from "@/lib/i18n";
import { site, siteMeta } from "@/lib/site";
import "./globals.css";

/*
 * Latin (including Azerbaijani ə and Turkish ı/ğ/ş, both inside latin-ext)
 * and Cyrillic come from Inter and Playfair. Neither covers Georgian, so the
 * Noto Georgian families sit next in each stack and the browser falls back
 * per glyph. See --font-sans / --font-display in globals.css.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const georgianSans = Noto_Sans_Georgian({
  variable: "--font-georgian-sans",
  subsets: ["georgian", "latin"],
  display: "swap",
});

const georgianSerif = Noto_Serif_Georgian({
  variable: "--font-georgian-serif",
  subsets: ["georgian", "latin"],
  display: "swap",
});

/*
 * The <head> is produced before a visitor picks a language, so it carries the
 * default locale. Per-locale metadata and hreflang alternates arrive with
 * URL-level localization (/az, /tr, /en, /ka, /ru) in the next phase.
 */
const title = pick(siteMeta.title, defaultLocale);
const description = pick(siteMeta.description, defaultLocale);

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: title, template: `%s · ${site.name}` },
  description,
  keywords: [
    "Address Realty",
    "daşınmaz əmlak Gürcüstan",
    "Gürcistan gayrimenkul yatırım",
    "real estate Georgia",
    "property investment Tbilisi",
    "Batumi investment",
    "недвижимость Грузия",
    "უძრავი ქონება ინვესტიცია",
  ],
  openGraph: {
    type: "website",
    locale: localeMeta[defaultLocale].htmlLang,
    url: site.url,
    siteName: site.name,
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0a0b0d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      // Server-rendered in the default locale; LocaleProvider rewrites this
      // attribute when the visitor switches language.
      lang={localeMeta[defaultLocale].htmlLang}
      // Next.js 16 no longer overrides scroll-behavior during navigation
      // unless this attribute is present.
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} ${georgianSans.variable} ${georgianSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ink-950 font-sans">
        {children}
      </body>
    </html>
  );
}
