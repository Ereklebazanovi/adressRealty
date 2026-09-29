import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { ContactCta } from "@/components/site/contact-cta";
import { WhyGeorgiaBody } from "@/components/site/why-georgia";
import { readHomePage, readWhyGeorgiaPage } from "@/lib/firebase/pages-read";
import { readProjects } from "@/lib/firebase/projects-read";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { WHY_GEORGIA_PLACES, homeSection, type WhyGeorgiaPlace } from "@/lib/pages";
import { shareMetadata, site } from "@/lib/site";
import { placeLinkOf, type PlaceLink } from "@/lib/why-georgia";

const PATH = "why-georgia";

/**
 * Why Georgia - Georgia, Tbilisi, Batumi - asked for on the 2026-09-26 call
 * as a page of its own, with photos.
 *
 * The words come from the panel (`pages/why-georgia`), the photos too, with
 * the repo's copy and three temporary photos behind them (`lib/pages.ts`,
 * `lib/why-georgia.ts`). The page makes no claim a reader could check and
 * find wrong - no statistic, no law, no tax; see `DEFAULT_WHY_GEORGIA_PAGE`.
 * The one number on it by default is the count under each place's link, and
 * that is the catalogue's own.
 *
 * The share card is the locale's branded one, not a chapter photo: a raw
 * photograph is megabytes, more than a WhatsApp preview will load.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/why-georgia">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const title = pick(dict.meta.whyGeorgiaTitle, locale);
  const description = pick(dict.meta.whyGeorgiaDescription, locale);

  return {
    title,
    description,
    alternates: {
      canonical: localeUrl(site.url, locale, PATH),
      languages: hreflangAlternates(site.url, PATH),
    },
    // Open Graph and the X card together - see `shareMetadata`.
    ...shareMetadata(locale, {
      title,
      description,
      url: localeUrl(site.url, locale, PATH),
    }),
  };
}

export default async function WhyGeorgiaPage({
  params,
}: PageProps<"/[locale]/why-georgia">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  // Public projects only: the counts beside the links are what the
  // catalogue will show on the other side of the click.
  // The home page too, for the contact plate at the foot of this one.
  const [content, projects, home] = await Promise.all([
    readWhyGeorgiaPage(),
    readProjects(),
    readHomePage(),
  ]);
  const links = Object.fromEntries(
    WHY_GEORGIA_PLACES.map((place) => [place, placeLinkOf(projects, place)]),
  ) as Record<WhyGeorgiaPlace, PlaceLink | null>;

  return (
    <>
      <SiteHeader />

      <ViewTransition
        enter={{
          "nav-forward": "nav-forward",
          "nav-back": "nav-back",
          default: "none",
        }}
        exit={{
          "nav-forward": "nav-forward",
          "nav-back": "nav-back",
          default: "none",
        }}
        default="none"
      >
        <main className="flex-1 pt-24 sm:pt-28">
          {/* The page's one h1, on the server and without a reveal, as on
              About: the words a crawler and a link preview should find. */}
          <header className="mx-auto w-full max-w-7xl px-5 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-16 lg:pb-20">
            <div className="max-w-3xl">
              <p className="eyebrow text-brand-600">{pick(content.eyebrow, locale)}</p>
              <h1 className="mt-6 font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-balance text-petrol sm:text-[2.6rem] lg:text-[3rem]">
                {pick(content.title, locale)}
              </h1>
              <p className="mt-6 max-w-2xl text-[0.98rem] leading-[1.75] text-petrol/80 sm:text-[1.05rem]">
                {pick(content.lead, locale)}
              </p>
            </div>
          </header>

          <div className="border-t border-rule">
            <WhyGeorgiaBody content={content} links={links} />
          </div>

          <div className="border-t border-rule pt-14 sm:pt-16 lg:pt-20">
            <ContactCta copy={homeSection(home, "contact")} />
          </div>
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
