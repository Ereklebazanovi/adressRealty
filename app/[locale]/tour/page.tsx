import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { InvestmentTour } from "@/components/site/investment-tour";
import { WhyUs } from "@/components/site/why-us";
import { Faq } from "@/components/site/faq";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { shareMetadata, site } from "@/lib/site";
import { readFileMeta, readHomePage } from "@/lib/firebase/pages-read";
import { homeSection } from "@/lib/pages";
import { readTourPackages } from "@/lib/firebase/tour-packages-read";
import { readPartners } from "@/lib/firebase/partners-read";

const PATH = "tour";

/**
 * The VIP investment tour, at its own URL.
 *
 * The page an advertisement for the tour lands on, which is the whole reason it
 * exists as a route: a campaign selling a flight to Georgia and a campaign
 * selling a two-bedroom in Batumi were reaching the same URL and reporting as
 * one number.
 *
 * ## What is on it, and why in this order
 *
 * The tour section with its booking form, because that is what the visitor
 * clicked for and it should be above the fold's second screen rather than
 * behind an argument. Then Why Us, which is the argument — five reasons the
 * agency is worth flying to, crypto settlement among them. Then the FAQ, whose
 * four questions are the ones a foreign buyer asks before they ask about a
 * building: may I own it, must I fly in, what does the state take, what do you
 * take. On a page whose entire proposition is "come to Georgia", those are the
 * objections standing between reading and booking.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tour">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const title = pick(dict.meta.tourTitle, locale);
  const description = pick(dict.meta.tourDescription, locale);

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

export default async function TourPage({
  params,
}: PageProps<"/[locale]/tour">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  // Both empty-safe: no packages and no PDF is the page as it always was.
  const [packages, bankDetails, partners, home] = await Promise.all([
    readTourPackages(),
    readFileMeta("bank-details"),
    readPartners(),
    // Why Us and the FAQ below are the home page's sections, as edited.
    readHomePage(),
  ]);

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
        <main className="flex-1 pt-20 sm:pt-24">
          {/* The form is here rather than on the home page's copy of this
              section: somebody on this route has already decided to read
              about a tour. */}
          <InvestmentTour
            headingAs="h1"
            packages={packages}
            bankDetailsHref={bankDetails ? "/api/files/bank-details" : null}
            // The companies the tour is run with (the call named "Alliance").
            partners={partners.filter((partner) => partner.type === "tour")}
          />
          <WhyUs copy={homeSection(home, "why")} />
          <Faq copy={homeSection(home, "faq")} />
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
