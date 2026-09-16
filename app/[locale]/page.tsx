import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { StatsBand } from "@/components/site/stats-band";
import { FeaturedProjects } from "@/components/site/featured-projects";
import { WhyUs } from "@/components/site/why-us";
import { DevelopersStrip } from "@/components/site/developers-strip";
import { ContactCta } from "@/components/site/contact-cta";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { FilterProvider } from "@/components/site/filter-context";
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

export default function Home() {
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
            <FeaturedProjects />
          </FilterProvider>

          <WhyUs />
          <DevelopersStrip />
          <ContactCta />
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
