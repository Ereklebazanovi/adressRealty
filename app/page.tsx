import { SiteHeader } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { FeaturedProjects } from "@/components/site/featured-projects";
import { WhyUs } from "@/components/site/why-us";
import { DevelopersStrip } from "@/components/site/developers-strip";
import { ContactCta } from "@/components/site/contact-cta";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { FilterProvider } from "@/components/site/filter-context";

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        {/* The hero search bar and the showcase grid share one filter state. */}
        <FilterProvider>
          <Hero />
          <FeaturedProjects />
        </FilterProvider>

        <WhyUs />
        <DevelopersStrip />
        <ContactCta />
      </main>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
