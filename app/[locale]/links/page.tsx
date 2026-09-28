import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinksHub } from "@/components/site/links-hub";
import { readProjects } from "@/lib/firebase/projects-read";
import { dict } from "@/lib/dictionary";
import { isLocale, localeUrl, pick } from "@/lib/i18n";
import { shareMetadata, site } from "@/lib/site";

/**
 * A single bio-link destination, not a search landing page. No canonical,
 * sitemap row or main-menu entry: the five URLs are reached from social
 * profiles and the language switcher, not from search results.
 */
export async function generateMetadata({ params }: PageProps<"/[locale]/links">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const title = pick(dict.meta.linksTitle, locale);
  const description = pick(dict.meta.linksDescription, locale);
  return {
    title,
    description,
    robots: { index: false, follow: false },
    ...shareMetadata(locale, { title, description, url: localeUrl(site.url, locale, "links") }),
  };
}

export default async function LinksPage({ params }: PageProps<"/[locale]/links">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // The default read excludes VIP, and only display fields cross the client
  // boundary. This is a public index of public projects, never a second
  // serializer of the portfolio.
  const projects = (await readProjects()).map((project) => ({
    slug: project.slug,
    name: project.name,
    location: pick(project.location, locale),
    priceUsd: project.priceUsd,
  }));
  return <LinksHub projects={projects} />;
}
