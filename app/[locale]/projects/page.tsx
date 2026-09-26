import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { Catalogue, CatalogueFromQuery } from "@/components/site/catalogue";
import { readProjects } from "@/lib/firebase/projects-read";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { shareMetadata, site } from "@/lib/site";

const PATH = "projects";

/**
 * The catalogue route.
 *
 * This is the page a Meta campaign for the portfolio lands on. It used to be
 * an anchor on the home page, which meant every ad — for Batumi, for finished
 * buildings, for anything under $100k — pointed at one URL, and the reports
 * could tell you the home page got clicks and nothing else.
 *
 * Statically prerendered for all five locales like the rest of the site. The
 * filters arrive in the query string and are read on the client, not through
 * `searchParams` — touching that would opt this route into dynamic rendering
 * and cost the prerender for the sake of state the browser can hold.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/projects">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const title = pick(dict.meta.projectsTitle, locale);
  const description = pick(dict.meta.projectsDescription, locale);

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

export default async function ProjectsPage({
  params,
}: PageProps<"/[locale]/projects">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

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
        <main className="flex-1 pt-24 sm:pt-28">
          {/*
           * The filter query is read on the client, which a static route may
           * only do inside a Suspense boundary. The fallback is the same page
           * with no filters applied — it is what gets prerendered, so the HTML
           * a crawler sees is the full catalogue, and a filtered URL narrows it
           * on hydration.
           *
           * The fallback deliberately renders `Catalogue` rather than the
           * query-reading variant: a fallback is rendered during the prerender
           * too, so one that called `useSearchParams` would fail the build for
           * the same reason the boundary exists.
           */}
          <Suspense fallback={<Catalogue projects={projects} />}>
            <CatalogueFromQuery projects={projects} />
          </Suspense>
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
