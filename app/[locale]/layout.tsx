import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import {
  Inter,
  Noto_Sans_Georgian,
  Noto_Serif_Georgian,
  Playfair_Display,
} from "next/font/google";
import { LocaleProvider } from "@/components/site/locale-context";
import { isLocale, locales, localeMeta, pick } from "@/lib/i18n";
import { site, siteMeta } from "@/lib/site";
import "../globals.css";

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

/** The five supported languages are the only valid first segments. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/** Anything outside that list is a 404 rather than a runtime-rendered page. */
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return {
    metadataBase: new URL(site.url),
    title: {
      default: pick(siteMeta.title, locale),
      template: `%s · ${site.name}`,
    },
    description: pick(siteMeta.description, locale),
    openGraph: {
      type: "website",
      locale: localeMeta[locale].htmlLang,
      siteName: site.name,
      title: pick(siteMeta.title, locale),
      description: pick(siteMeta.description, locale),
    },
    twitter: {
      card: "summary_large_image",
      title: pick(siteMeta.title, locale),
      description: pick(siteMeta.description, locale),
    },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  themeColor: "#0a0b0d",
  colorScheme: "dark",
};

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html
      lang={localeMeta[locale].htmlLang}
      // Next.js 16 no longer overrides scroll-behavior during navigation
      // unless this attribute is present.
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${playfair.variable} ${georgianSans.variable} ${georgianSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ink-950 font-sans">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
