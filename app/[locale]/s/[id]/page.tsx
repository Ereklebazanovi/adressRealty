import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { RevokedView, SelectionView } from "@/components/selection/selection-view";
import { ViewBeacon } from "@/components/selection/view-beacon";
import { dict } from "@/lib/dictionary";
import { readProjects } from "@/lib/firebase/projects-read";
import { readSelection } from "@/lib/firebase/selections-read";
import { isLocale, localeMeta, localeUrl, pick } from "@/lib/i18n";
import { resolveItems } from "@/lib/selections";
import { shareMetadata, site } from "@/lib/site";
import { protectVipProject } from "@/lib/vip-media";
import { visitorPriceText, visitorSelectionItems } from "@/lib/project-prices";

/**
 * A personal selection: `/[locale]/s/{id}`.
 *
 * The one public route that is deliberately none of the four things
 * AGENTS.md asks of a public section. It is not in the sitemap, carries no
 * canonical and no hreflang, has no row in the nav, and tells crawlers not
 * to index it. It is a letter to one person, not a page of the catalogue.
 *
 * It is also **not** disallowed in robots.txt, which is the obvious move and
 * the wrong one: a crawler that may not fetch the page never reads its
 * `noindex`, and may list the bare URL anyway if it finds a link to it. The
 * WhatsApp preview fetcher has to reach the page too, or the link arrives
 * without its card.
 *
 * Rendered per request. The contents never change after creation, but
 * whether the link was revoked does, and so do the prices beside it.
 */

/**
 * The locale layout sets `false` for its own segment. This segment has no
 * list to prerender - selections are created after every build - so an id
 * must be rendered on request rather than 404'd.
 */
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/s/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();

  const selection = await readSelection(id);
  if (!selection) notFound();

  const one = selection.items.length === 1;
  const title = pick(
    one ? dict.selection.headingOne : dict.selection.headingMany,
    locale,
  );
  // The projects, by name: what a preview has room for, and what a client
  // scanning their chats would recognise. Taken from the snapshot, so the
  // preview never waits on a second read.
  const description = [
    ...new Set(selection.items.map((item) => item.snapshot.projectName)),
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title,
    description,
    // Overrides the layout's `index, follow`. See the header above.
    robots: { index: false, follow: false },
    // The link is the key to this page. Leaving it in a Referer header on
    // every click out - to Google Maps, to a developer's site - would hand
    // it to whoever runs those servers.
    referrer: "no-referrer",
    // `own`: no `images`, because `opengraph-image.tsx` beside this file
    // supplies the card. The helper also restores what writing these objects
    // by hand had dropped - og:type, og:site_name and the X card's size.
    ...shareMetadata(locale, {
      title,
      description,
      url: localeUrl(site.url, locale, `s/${id}`),
      image: "own",
    }),
  };
}

export default async function SelectionPage({
  params,
}: PageProps<"/[locale]/s/[id]">) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();

  // Nothing below may be prerendered or served from a cached render: a
  // revoked link has to stop working the moment the broker revokes it.
  await connection();

  const selection = await readSelection(id);
  if (!selection) notFound();

  if (selection.revokedAt) {
    return (
      <>
        <div className="print:hidden">
          <SiteHeader />
        </div>
        <main className="flex flex-1 flex-col">
          <RevokedView id={id} />
        </main>
        <SiteFooter />
      </>
    );
  }

  /*
   * `fresh`, like /admin/offers and for its reason: this page quotes prices
   * to a named client. The catalogue can be an hour stale; a personal offer
   * cannot. It is also the page least able to survive the fetch cache's
   * known failure - one empty response cached across a deploy would turn
   * every apartment on it into "no longer available".
   *
   * `includeVip`, because this page is the way into the VIP tier: the link
   * is the key, and a VIP apartment on it must resolve rather than read as
   * withdrawn.
   */
  const projects = (await readProjects({ fresh: true, includeVip: true }))
    .map((project) => protectVipProject(project, "s", id));
  const items = visitorSelectionItems(resolveItems(selection, projects), locale);

  // Formatted here, on one clock, so the server and the browser cannot
  // disagree about the date and trip a hydration mismatch.
  const dateFormat = new Intl.DateTimeFormat(localeMeta[locale].htmlLang, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Tbilisi",
  });
  const prepared = selection.createdAt
    ? dateFormat.format(new Date(selection.createdAt))
    : null;
  // The client may have read the first version; an edited page says so.
  const updated = selection.editedAt
    ? dateFormat.format(new Date(selection.editedAt))
    : null;

  return (
    <>
      <div className="print:hidden">
        <SiteHeader />
      </div>
      <main className="flex-1">
        <SelectionView
          id={id}
          recipientName={selection.recipientName}
          intro={projects.some(project => project.pricesHidden && selection.items.some(item => item.projectSlug === project.slug)) ? visitorPriceText(selection.intro, locale) : selection.intro}
          prepared={prepared}
          updated={updated}
          items={items}
        />
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
      <ViewBeacon id={id} />
    </>
  );
}
