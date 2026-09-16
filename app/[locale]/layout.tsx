import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import {
  Archivo,
  Bodoni_Moda,
  Inter,
  Noto_Sans_Georgian,
  Noto_Serif_Georgian,
  Playfair_Display,
} from "next/font/google";
import { LocaleProvider } from "@/components/site/locale-context";
import { PageLoader } from "@/components/site/page-loader";
import { ScrollRail } from "@/components/site/scroll-rail";
import { ThemeProvider } from "@/components/site/theme-provider";
import { isLocale, locales, localeMeta, pick } from "@/lib/i18n";
import { site, siteMeta } from "@/lib/site";
import "../globals.css";

/*
 * Three scripts, four slots. Archivo and Bodoni Moda carry Latin — which
 * includes Azerbaijani ə and Turkish ı/ğ/ş, both inside latin-ext — but
 * neither ships Cyrillic or Georgian. So Inter and Playfair are loaded
 * with the Cyrillic subset *only*, purely to catch Russian, and the Noto
 * Georgian families catch Georgian. The browser resolves this per glyph,
 * so a single mixed string still renders correctly.
 * See --font-sans / --font-display in globals.css for the stack order.
 */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["cyrillic"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["cyrillic"],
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
  // The toggle can put either theme on either OS, so the document advertises
  // both and the browser chrome tint follows the ivory default.
  themeColor: "#f7f4ef",
  colorScheme: "light dark",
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
      // next-themes writes the class before paint, which the server cannot
      // know about; without this React reports it as a hydration mismatch.
      suppressHydrationWarning
      className={`${archivo.variable} ${bodoni.variable} ${inter.variable} ${playfair.variable} ${georgianSans.variable} ${georgianSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ivory font-sans">
        <ThemeProvider>
          <LocaleProvider locale={locale}>
            <PageLoader />
            <ScrollRail />
            {children}
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
