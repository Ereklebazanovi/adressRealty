import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/components/site/locale-context";
import { BrokersProvider } from "@/components/site/brokers-context";
import { readBrokers } from "@/lib/firebase/brokers-read";
import { PageLoader } from "@/components/site/page-loader";
import { ScrollRail } from "@/components/site/scroll-rail";
import { SettingsProvider } from "@/components/site/settings-context";
import { ThemeProvider } from "@/components/site/theme-provider";
import { readSiteSettings } from "@/lib/firebase/settings-read";
import { readNbgRates } from "@/lib/fx-read";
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

  // A cached `fetch`, so the 40 pages still prerender at build time — the
  // revalidate window on that call is what turns them into ISR and lets a
  // settings change reach the site without a deploy. See `readSiteSettings`.
  // The NBG rates ride the same window; `null` falls back to the panel's.
  // The brokers too (2026-09-27): every form on the site may offer them.
  const [settings, fx, brokers] = await Promise.all([
    readSiteSettings(),
    readNbgRates(),
    readBrokers(),
  ]);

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
            <SettingsProvider settings={settings} fx={fx}>
              <BrokersProvider brokers={brokers}>
                <PageLoader />
                <ScrollRail />
                {children}
              </BrokersProvider>
            </SettingsProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
