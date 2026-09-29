import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { StatsBand } from "@/components/site/stats-band";
import { FeaturedProjects } from "@/components/site/featured-projects";
import { WhyUs } from "@/components/site/why-us";
import { DevelopersStrip } from "@/components/site/developers-strip";
import { Faq } from "@/components/site/faq";
import { InvestmentTour } from "@/components/site/investment-tour";
import { ContactCta } from "@/components/site/contact-cta";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { FilterProvider } from "@/components/site/filter-context";
import { readProjects } from "@/lib/firebase/projects-read";
import { readHomePage, readVipPage } from "@/lib/firebase/pages-read";
import { readPartners } from "@/lib/firebase/partners-read";
import { PartnersStrip } from "@/components/site/partners-strip";
import { homeSection } from "@/lib/pages";
import { vipGlanceOf } from "@/lib/vip";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { locationOptionsOf } from "@/lib/locations";
import { developersOf } from "@/lib/developers";
import { site, siteMeta } from "@/lib/site";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return {
    title: pick(siteMeta.title, locale),
    description: pick(siteMeta.description, locale),
    alternates: {
      canonical: localeUrl(site.url, locale),
      languages: hreflangAlternates(site.url),
    },
  };
}

/**
 * The showcase is read here, on the server, and handed down.
 *
 * A cached `fetch`, so the page still prerenders — the revalidate window on
 * that call is what makes this ISR, and `/api/revalidate` is what makes a
 * broker's edit appear without waiting for it.
 */
export default async function Home() {
  /*
   * Two reads: the showcase never includes VIP, and the search card's VIP
   * face needs only how many there are and where - `vipGlanceOf`, nothing
   * that names a project. The second goes through the server's credential,
   * since the rules refuse VIP documents to an anonymous read.
   */
  const [projects, withVip, vipPage, partners, home] = await Promise.all([
    readProjects(),
    readProjects({ includeVip: true }),
    readVipPage(),
    readPartners(),
    readHomePage(),
  ]);
  const vip = {
    ...vipGlanceOf(withVip),
    title: vipPage.title,
    points: vipPage.benefits.map((benefit) => benefit.title),
  };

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
        <main className="flex-1">
          {/*
           * The hero's search bar holds the three selections and its button
           * carries them to `/[locale]/projects`. The provider is here for
           * that state alone now — the showcase below no longer filters,
           * because the filtered list has its own route.
           *
           * The locations are passed for the dropdown rather than for
           * filtering: they are the portfolio's own, so the hero offers
           * Telavi the moment a project in Telavi is published, and offers
           * nothing that would land the visitor on an empty catalogue.
           */}
          <FilterProvider locations={locationOptionsOf(projects)}>
            <Hero vip={vip} copy={homeSection(home, "hero")} />
          </FilterProvider>

          <StatsBand stats={home.stats} />
          <FeaturedProjects projects={projects} copy={homeSection(home, "showcase")} />

          <WhyUs copy={homeSection(home, "why")} />
          <DevelopersStrip developers={developersOf(projects)} />
          {/* The other half of "who we work with": from the panel, hidden
              while there is nobody in it. */}
          <PartnersStrip partners={partners} />
          {/* Directly before the contact section on purpose: these four
              questions are the objections that stop an enquiry being sent,
              so they are answered in the last screen before it is asked for. */}
          <Faq copy={homeSection(home, "faq")} />
          {/* Descending intent, and this is the top of it: the tour asks the
              visitor for a flight, the plate below asks for a message, the
              form under that asks for a number. Someone who will not book
              falls through to a smaller commitment rather than to nothing.
              The form itself lives on `/tour`; here the section ends in a
              link to it. */}
          <InvestmentTour withForm={false} />
          <ContactCta copy={homeSection(home, "contact")} />
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
