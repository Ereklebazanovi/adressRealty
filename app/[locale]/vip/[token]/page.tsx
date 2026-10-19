import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { VipMemberView, VipRevokedView } from "@/components/vip/vip-member";
import { readProjects } from "@/lib/firebase/projects-read";
import { readVipAccess } from "@/lib/firebase/vip-access-read";
import { isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict, fill } from "@/lib/dictionary";
import { shareMetadata, site } from "@/lib/site";
import { protectVipProject } from "@/lib/vip-media";

/**
 * A VIP member's personal link. The terms of `/s/[id]`, for its reasons
 * (AGENTS.md, Routing): `noindex`, no canonical, no hreflang, no sitemap
 * entry, no menu row, and not disallowed in robots.txt - a crawler that may
 * not fetch the page never reads its `noindex`, and the WhatsApp preview has
 * to reach it. The id is the only lock.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/vip/[token]">): Promise<Metadata> {
  const { locale, token } = await params;
  if (!isLocale(locale)) notFound();

  const access = await readVipAccess(token);
  if (!access) notFound();

  const title = access.recipientName
    ? fill(pick(dict.vip.personalTitle, locale), { name: access.recipientName })
    : pick(dict.vip.personalTitleAnon, locale);
  const description = pick(dict.vip.personalLead, locale);

  return {
    title,
    description,
    robots: { index: false, follow: false },
    // The link is the key; a Referer on every click out would hand it over.
    referrer: "no-referrer",
    ...shareMetadata(locale, {
      title,
      description,
      url: localeUrl(site.url, locale, `vip/${token}`),
    }),
  };
}

export default async function VipMemberRoute({
  params,
}: PageProps<"/[locale]/vip/[token]">) {
  const { locale, token } = await params;
  if (!isLocale(locale)) notFound();

  // Never prerendered or served from a cached render: a revoked link stops
  // working the moment it is revoked.
  await connection();

  const access = await readVipAccess(token);
  if (!access) notFound();

  if (access.revokedAt) {
    return (
      <>
        <SiteHeader />
        <main className="flex flex-1 flex-col">
          <VipRevokedView />
        </main>
        <SiteFooter />
      </>
    );
  }

  // `fresh`, as a selection is: a member is shown prices and told this is
  // everything, so an hour-stale collection would be a wrong answer.
  const projects = (await readProjects({ fresh: true, includeVip: true }))
    .filter((project) => project.visibility === "vip")
    .map((project) => protectVipProject(project, "vip", token));

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <VipMemberView id={access.id} recipientName={access.recipientName} managerId={access.managerId} projects={projects} />
      </main>
      <SiteFooter />
    </>
  );
}
