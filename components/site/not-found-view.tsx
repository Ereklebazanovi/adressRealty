"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "./header";
import { SiteFooter } from "./footer";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { LocaleProvider, useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";
import { dict, fill } from "@/lib/dictionary";
import { localeFromPath, localeMeta } from "@/lib/i18n";

/**
 * The 404 page's body, language and all. Mounted by
 * `app/global-not-found.tsx`.
 *
 * ## Why it converts instead of apologising
 *
 * A broken link here is not a stray visitor. The agency's distribution is a
 * broker sending a link on WhatsApp, so the people who land on a dead URL are
 * the people who were sent one — an investor who already clicked. Without
 * this page they meet Next.js's stock 404: English, unstyled, no header, no
 * way back. Inside a WhatsApp browser that reads as "this company is gone".
 *
 * Hence two exits, and the second is the point: the WhatsApp message is
 * prefilled with the address that failed, which makes a dead link into both a
 * lead and a bug report. It arrives in the panel under `not_found`, so the
 * office can see which link they are still circulating.
 *
 * ## Why the locale is resolved here rather than on the server
 *
 * `global-not-found.tsx` is reached at the routing level: it gets no `params`
 * and — measured, not assumed — `proxy.ts` does not run for it, so a request
 * header cannot carry the path either. What does survive is the router
 * context: `usePathname()` resolves to the real path during the *server*
 * render, verified by reading it out of the SSR'd HTML. So it is safe to
 * branch on, with no hydration mismatch, and this component owns the
 * `LocaleProvider` that the rest of the page reads.
 */
export function NotFoundView() {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);

  useEffect(() => {
    // The document element is written by a Server Component that cannot know
    // the locale, so the honest `lang` is set once on the client. An effect,
    // not a render, so the server's HTML and the first client render agree.
    document.documentElement.lang = localeMeta[locale].htmlLang;
  }, [locale]);

  return (
    <LocaleProvider locale={locale}>
      <SiteHeader />
      <main className="flex-1">
        <NotFoundBody pathname={pathname} />
      </main>
      <SiteFooter />
    </LocaleProvider>
  );
}

/** Split out only so it sits inside the provider above and can call `t()`. */
function NotFoundBody({ pathname }: { pathname: string }) {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { wa } = useSettings();

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(t(dict.notFound.enquiry), { path: pathname });

  return (
    <section className="mx-auto w-full max-w-7xl px-5 py-28 sm:px-6 lg:py-40">
      {/* Held to a column and set left, like a page of the portfolio — a
          centred plate here would read as an error screen borrowed from
          somewhere else. */}
      <div className="max-w-xl">
        <span className="eyebrow flex items-center gap-3 text-brand-600">
          <span className="tabular-nums">404</span>
          <span className="h-px w-8 bg-rule" />
          {t(dict.notFound.eyebrow)}
        </span>

        <h1 className="mt-8 font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-petrol text-balance sm:text-[2.6rem] lg:text-[3rem]">
          {t(dict.notFound.title)}
        </h1>

        <p className="mt-7 text-[0.95rem] leading-[1.75] text-petrol/75">
          {t(dict.notFound.description)}
        </p>

        {/* The address that failed, quoted back. It tells a visitor they are
            not lost, and gives them something exact to paste to the broker if
            they close the page instead of writing. */}
        <p className="mt-8 truncate font-mono text-[0.78rem] text-petrol/45">
          {pathname}
        </p>

        <div className="mt-10 h-px w-14 bg-rule" />

        <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row">
          <Link
            href={`/${locale}/projects`}
            className="group inline-flex items-center justify-center gap-3 rounded-xl bg-brand-600 px-7 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:px-9"
          >
            {t(dict.notFound.cta)}
            <ArrowUpRight className="hidden size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:block" />
          </Link>

          <a
            href={wa(enquiryText)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              captureLead({
                channel: "whatsapp",
                placement: "not_found",
                message: enquiryText,
              })
            }
            className="inline-flex items-center justify-center gap-3 rounded-xl border border-rule px-9 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-petrol transition-colors duration-300 hover:border-petrol/35 hover:bg-petrol/[0.04]"
          >
            <WhatsAppIcon className="size-[1.1rem] shrink-0" />
            {t(dict.header.whatsappConsult)}
          </a>
        </div>
      </div>
    </section>
  );
}
