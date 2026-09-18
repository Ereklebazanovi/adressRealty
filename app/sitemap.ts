import type { MetadataRoute } from "next";
import { readProjects } from "@/lib/firebase/projects-read";
import { hreflangAlternates, locales, localeUrl } from "@/lib/i18n";
import { site } from "@/lib/site";

/**
 * The sitemap.
 *
 * The site already emits a complete `hreflang` set in every page's `<head>`,
 * which is what tells a crawler that five URLs are one page in five
 * languages. That signal only works on pages the crawler has found, and a
 * boutique portfolio has almost no inbound links to find them by — the
 * traffic is meant to arrive from a broker's WhatsApp message, which no
 * crawler ever sees. So discovery has to be declared rather than earned.
 *
 * ## One entry per language, not one per page
 *
 * Google's specification is explicit that every language version appears as
 * its own `<url>`, each carrying the *complete* alternate set including
 * itself. Seven pages across five languages is therefore thirty-five
 * entries, not seven — and `hreflangAlternates` is the same helper the pages
 * use for their `<head>`, so the two can never disagree.
 *
 * ## Why the portfolio is read rather than listed
 *
 * `readProjects()` is the showcase the site actually renders, cached under
 * the same tag as the pages. A project a broker publishes reaches the sitemap
 * on the same revalidation that puts it on the grid, and one held back for
 * having no floor plans is absent from both.
 */

/**
 * `lastModified` is deliberately omitted.
 *
 * A project document carries no modification time that survives into
 * `Project`, so the only honest options were a stamp from the current build —
 * which would claim every page changed on every deploy — or nothing. Google
 * discards a `lastmod` it decides is unreliable, and "everything changed at
 * once, again" is the pattern it discards. Nothing is the truthful answer.
 *
 * `priority` and `changeFrequency` are kept even though Google ignores both:
 * Yandex still reads them, and a meaningful share of this audience searches
 * in Russian.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await readProjects();

  const paths = [
    { path: "", changeFrequency: "weekly" as const, priority: 1 },
    ...projects.map((project) => ({
      path: `projects/${project.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];

  return paths.flatMap(({ path, changeFrequency, priority }) =>
    locales.map((locale) => ({
      url: localeUrl(site.url, locale, path),
      changeFrequency,
      priority,
      alternates: { languages: hreflangAlternates(site.url, path) },
    })),
  );
}
