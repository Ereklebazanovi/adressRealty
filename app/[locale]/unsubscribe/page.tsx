import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import {
  UnsubscribePanel,
  unsubscribeHeading,
} from "@/components/site/unsubscribe-panel";
import { isLocale, pick } from "@/lib/i18n";

/**
 * /[locale]/unsubscribe — where the footer link lands.
 *
 * A page, not a redirect into the endpoint, because the endpoint acts and
 * this one only asks. Mail scanners open every link in a message before a
 * person does; anything that unsubscribed on a `GET` would be removing people
 * who never clicked. The button inside posts.
 *
 * Excluded from indexing rather than merely uninteresting to a crawler: the
 * URL carries a contact id and a signed token, and neither belongs in a
 * search result. `dynamic` for the same reason — there is nothing here worth
 * caching, and a cached copy would be one bearing somebody's token.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/unsubscribe">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return {
    title: pick(unsubscribeHeading, locale),
    robots: { index: false, follow: false, nocache: true },
  };
}

export default async function UnsubscribePage({
  params,
  searchParams,
}: PageProps<"/[locale]/unsubscribe">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const query = await searchParams;
  const contactId = typeof query.c === "string" ? query.c : "";
  const token = typeof query.t === "string" ? query.t : "";

  /*
   * The token is not verified here.
   *
   * It is checked by the endpoint, which is the only place it can be checked
   * where the answer cannot be skipped. Verifying it a second time on the
   * page would only decide whether to render a button, and a page that said
   * "invalid link" before anyone pressed anything would be telling a prober
   * which tokens are worth trying.
   */
  const usable = Boolean(contactId && token);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-5 py-20 sm:px-8 sm:py-28">
        <h1 className="font-display text-3xl leading-tight text-petrol sm:text-4xl">
          {pick(unsubscribeHeading, locale)}
        </h1>
        <div className="mt-6">
          {usable ? (
            <UnsubscribePanel
              locale={locale}
              contactId={contactId}
              token={token}
            />
          ) : (
            <p className="text-[0.95rem] leading-relaxed text-petrol/75">
              {pick(
                {
                  az: "Bu link natamamdır. Zəhmət olmasa məktubdakı linki tam açın.",
                  tr: "Bu bağlantı eksik. Lütfen e-postadaki bağlantıyı eksiksiz açın.",
                  en: "This link is incomplete. Please open the link from the email in full.",
                  ka: "ბმული არასრულია. გთხოვთ, წერილიდან ბმული სრულად გახსნათ.",
                  ru: "Ссылка неполная. Пожалуйста, откройте ссылку из письма целиком.",
                },
                locale,
              )}
            </p>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
