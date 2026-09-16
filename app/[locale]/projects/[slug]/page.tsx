import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { ProjectDetail } from "@/components/project/project-detail";
import { getProject, projects } from "@/lib/data";
import {
  hreflangAlternates,
  isLocale,
  localeUrl,
  pick,
} from "@/lib/i18n";
import { site } from "@/lib/site";

/**
 * The parent [locale] segment already enumerates the languages, so this only
 * has to contribute the slugs — Next combines the two.
 */
export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

/** Unknown slugs are a 404 rather than a page rendered at request time. */
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/projects/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const project = getProject(slug);
  if (!project) notFound();

  const path = `projects/${project.slug}`;
  const title = `${project.name} — ${pick(project.district, locale)}`;
  const description = pick(project.about, locale);

  return {
    title,
    description,
    alternates: {
      canonical: localeUrl(site.url, locale, path),
      languages: hreflangAlternates(site.url, path),
    },
    openGraph: {
      title,
      description,
      url: localeUrl(site.url, locale, path),
      images: [{ url: project.image, alt: pick(project.imageAlt, locale) }],
    },
  };
}

export default async function ProjectPage({
  params,
}: PageProps<"/[locale]/projects/[slug]">) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const project = getProject(slug);
  if (!project) notFound();

  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <ProjectDetail project={project} />
      </main>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
