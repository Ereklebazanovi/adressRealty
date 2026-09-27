import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { WhyUs } from "@/components/site/why-us";
import { ContactCta } from "@/components/site/contact-cta";
import { Team } from "@/components/site/team";
import { hreflangAlternates, isLocale, localeUrl, pick } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { shareMetadata, site } from "@/lib/site";

const PATH = "about";

/**
 * About us, at its own URL - asked for on the 2026-09-26 call, for the
 * navbar.
 *
 * ## PLACEHOLDER COPY: waiting for the client's About text
 *
 * Nothing on this page was written for it. The intro is the hero's eyebrow
 * and subtitle, the body is Why Us, and the page closes on the contact block,
 * so every claim here is one the site already makes and nothing unconfirmed
 * about the agency - its founding, its people, its numbers - is invented to
 * fill the space. When Gubi and Emin send their text, it replaces the intro's
 * paragraph (and probably earns a section of its own above Why Us); the
 * heading `dict.about.title` and the route can stay.
 *
 * The figures band (`StatsBand`: "150+", "12+") is left off on purpose. It is
 * on the home page already, and an About page is where a reader checks a
 * figure, so no figure goes here until the client has confirmed it.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const title = pick(dict.meta.aboutTitle, locale);
  const description = pick(dict.meta.aboutDescription, locale);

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

export default async function AboutPage({
  params,
}: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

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
           * The page's one h1, rendered on the server and without a reveal:
           * it is the first thing on the page, and the words a crawler and a
           * shared-link preview should find without running anything.
           */}
          <header className="mx-auto w-full max-w-7xl px-5 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-16 lg:pb-20">
            <div className="max-w-3xl">
              <p className="eyebrow text-brand-600">
                {pick(dict.hero.eyebrow, locale)}
                {" · "}
                {pick(dict.hero.eyebrowPlaces, locale)}
              </p>
              <h1 className="mt-6 font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-petrol text-balance sm:text-[2.6rem] lg:text-[3rem]">
                {pick(dict.about.title, locale)}
              </h1>
              <p className="mt-6 max-w-2xl text-[0.98rem] leading-[1.75] text-petrol/80 sm:text-[1.05rem]">
                {pick(dict.hero.subtitle, locale)}
              </p>
            </div>
          </header>

          <WhyUs />
          {/* The brokers from the panel (2026-09-27); nothing while there are none. */}
          <Team />

          {/* The contact block carries no top padding of its own: on the home
              page the section above supplies it, and here Why Us ends on a
              rule. */}
          <div className="pt-14 sm:pt-16 lg:pt-20">
            <ContactCta />
          </div>
        </main>
      </ViewTransition>

      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
