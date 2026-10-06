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
 * itself. Every page across five languages is therefore five entries, not one
 * — and `hreflangAlternates` is the same helper the pages use for their
 * `<head>`, so the two can never disagree.
 *
 * ## Why the portfolio is read rather than listed
 *
 * A metadata route's cached XML can survive separately from the grid. Read
 * public projects fresh on each crawl so a publication never depends on the
 * XML's previous ISR response or a restored data cache. Unfinished projects
 * remain absent, and VIP stays excluded by the reader's public query.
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
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = await readProjects({ fresh: true });

  const paths = [
    { path: "", changeFrequency: "weekly" as const, priority: 1 },
    /*
     * The standalone routes, above the individual projects.
     *
     * The catalogue ranks with the home page rather than below it: it is the
     * page the advertising points at and the one that changes whenever the
     * portfolio does. The tour, contact and about routes are stable pages
     * that earn their place by being linkable at all — as anchors they had
     * none. `tests/sitemap.test.ts` fails if a menu row is missing here.
     */
    { path: "projects", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "tour", changeFrequency: "monthly" as const, priority: 0.9 },
    // The public VIP page. A member's personal link, /vip/{id}, is never here.
    { path: "vip", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "contact", changeFrequency: "yearly" as const, priority: 0.6 },
    // Placeholder copy for now, but the URL is permanent: it is in the menu.
    { path: "about", changeFrequency: "yearly" as const, priority: 0.6 },
    // Why Georgia (2026-09-27): editorial, and in the menu.
    { path: "why-georgia", changeFrequency: "monthly" as const, priority: 0.7 },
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
