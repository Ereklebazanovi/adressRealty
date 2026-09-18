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
import { ContactCta } from "@/components/site/contact-cta";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { FilterProvider } from "@/components/site/filter-context";
import { readProjects } from "@/lib/firebase/projects-read";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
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
  const projects = await readProjects();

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
          {/* The hero search bar and the showcase grid share one filter state. */}
          <FilterProvider>
            <Hero />
            <StatsBand />
            <FeaturedProjects projects={projects} />
          </FilterProvider>

          <WhyUs />
          <DevelopersStrip />
          {/* Directly before the contact section on purpose: these four
              questions are the objections that stop an enquiry being sent,
              so they are answered in the last screen before it is asked for. */}
          <Faq />
          <ContactCta />
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
