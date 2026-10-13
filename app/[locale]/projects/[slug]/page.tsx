import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { ProjectDetail } from "@/components/project/project-detail";
import { readAvailability } from "@/lib/firebase/availability-read";
import { readProjectBySlug, readProjects } from "@/lib/firebase/projects-read";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { shareMetadata, site } from "@/lib/site";
import { visitorAvailability } from "@/lib/project-prices";

/**
 * The parent [locale] segment already enumerates the languages, so this only
 * has to contribute the slugs — Next combines the two.
 *
 * Read from Firestore at build time now. A project the broker adds afterwards
 * is not in this list, which is exactly what `dynamicParams` is for.
 */
export async function generateStaticParams() {
  const projects = await readProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

/**
 * A slug not prerendered above is rendered on demand rather than 404'd.
 *
 * This used to be `false`, which was right when the portfolio could only
 * change by deploying. Now a broker can publish a project and send the link
 * in the same minute, and a 404 until the next build would be the wrong
 * answer. A genuinely unknown slug still 404s — `readProjectBySlug` returns
 * null and `notFound()` is called below.
 */
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/projects/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const project = await readProjectBySlug(slug);
  if (!project) notFound();

  const path = `projects/${project.slug}`;
  const title = `${project.name} - ${pick(project.district, locale)}`;
  const description = pick(project.about, locale);

  /*
   * A VIP project opens by its URL - a broker's selection links here - and
   * says nothing to a search engine: the same terms as `/s/[id]`. No
   * canonical and no hreflang, because both are claims that this page is
   * the public, indexable version of something, and it is not. Left out of
   * `generateStaticParams` and the sitemap by `readProjects`' default.
   */
  if (project.visibility === "vip") {
    return {
      title,
      description,
      robots: { index: false, follow: false },
      // The map and the developer's site are links out; a Referer on each
      // would hand an unlisted address to whoever runs those servers.
      referrer: "no-referrer",
      // The card is `opengraph-image.tsx` beside this file - see below.
      ...shareMetadata(locale, {
        title,
        description,
        url: localeUrl(site.url, locale, path),
        image: "own",
      }),
    };
  }

  return {
    title,
    description,
    alternates: {
      canonical: localeUrl(site.url, locale, path),
      languages: hreflangAlternates(site.url, path),
    },
    ...shareMetadata(locale, {
      title,
      description,
      url: localeUrl(site.url, locale, path),
      image: "own",
      /*
       * `own`, so no `images` here on purpose — `opengraph-image.tsx` beside
       * this file supplies it.
       *
       * This used to hand over `project.image`, the raw building photograph,
       * and that had to be deleted rather than left to be overridden: the
       * documentation says file-based metadata takes priority, but measuring
       * the rendered `<head>` showed the opposite — the explicit array won and
       * the generated card was never referenced. It also shipped no
       * `og:image:width`/`height`, which is what leaves a WhatsApp preview
       * guessing at the crop.
       */
    }),
  };
}

export default async function ProjectPage({
  params,
}: PageProps<"/[locale]/projects/[slug]">) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const project = await readProjectBySlug(slug);
  if (!project) notFound();
  // The apartment board, when the office has uploaded one; `null` leaves
  // the page as it was before boards existed.
  const availability = visitorAvailability(await readAvailability(project.slug), project);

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
          <ProjectDetail project={project} availability={availability} />
        </main>
      </ViewTransition>

      <SiteFooter />
    </>
  );
}
