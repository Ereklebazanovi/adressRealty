import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { VipPage } from "@/components/vip/vip-sections";
import { readProjects } from "@/lib/firebase/projects-read";
import { readFileMeta, readVipPage } from "@/lib/firebase/pages-read";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { shareMetadata, site } from "@/lib/site";
import { vipSummaryOf, vipTeasersOf } from "@/lib/vip";
import { vipCoverKey } from "@/lib/vip-key";

const PATH = "vip";

/**
 * VIP, at its own URL (2026-09-27): what membership is, the collection as
 * blurred cards, and how to join.
 *
 * Indexable and in the menu, unlike a member's personal link - this is the
 * page that sells the membership, and it holds nothing a member pays for.
 * The line is drawn in `vipTeasersOf` (lib/vip.ts): this server component
 * reads the whole portfolio with `includeVip`, and the only thing it hands
 * to anything that renders is the teasers. Nothing else of a VIP project is
 * passed down, so nothing else can reach the HTML.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/vip">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const title = pick(dict.meta.vipTitle, locale);
  const description = pick(dict.meta.vipDescription, locale);

  return {
    title,
    description,
    alternates: {
      canonical: localeUrl(site.url, locale, PATH),
      languages: hreflangAlternates(site.url, PATH),
    },
    ...shareMetadata(locale, {
      title,
      description,
      url: localeUrl(site.url, locale, PATH),
    }),
  };
}

export default async function VipRoute({ params }: PageProps<"/[locale]/vip">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [content, projects, bankDetails] = await Promise.all([
    readVipPage(),
    readProjects({ includeVip: true }),
    readFileMeta("bank-details"),
  ]);
  const teasers = vipTeasersOf(projects, locale, vipCoverKey);
  const summary = vipSummaryOf(projects, locale);

  return (
    <>
      <SiteHeader />
      <ViewTransition
        enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }}
        default="none"
      >
        <main className="flex-1">
          <VipPage
            content={content}
            teasers={teasers}
            summary={summary}
            bankDetailsHref={bankDetails ? "/api/files/bank-details" : null}
          />
        </main>
      </ViewTransition>
      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
