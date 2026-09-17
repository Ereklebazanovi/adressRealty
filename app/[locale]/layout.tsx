import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/components/site/locale-context";
import { PageLoader } from "@/components/site/page-loader";
import { ScrollRail } from "@/components/site/scroll-rail";
import { ThemeProvider } from "@/components/site/theme-provider";
import { fontVariables } from "@/lib/fonts";
import { isLocale, locales, localeMeta, pick } from "@/lib/i18n";
import { site, siteMeta } from "@/lib/site";
import "../globals.css";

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
      className={`${fontVariables} h-full antialiased`}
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
