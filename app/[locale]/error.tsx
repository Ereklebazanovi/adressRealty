"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useSettings } from "@/components/site/settings-context";
import { dict } from "@/lib/dictionary";

/**
 * The error boundary for the localized site.
 *
 * What it is actually catching: the pages read the showcase and the settings
 * from Firestore over `fetch`. Those reads fall back to the repo on failure,
 * so the common case degrades quietly and never reaches here — which means
 * anything that does reach here is unexpected, and the page says so without
 * pretending to know more.
 *
 * `retry` rather than `reset`: Next.js 16.3 stabilised it, and it re-fetches
 * before re-rendering. `reset` only clears the boundary and re-renders the
 * same failed data, which for a read that timed out is a button that cannot
 * work.
 *
 * No lead capture on this page. A visitor looking at a broken screen is not a
 * qualified enquiry, and a lead row whose story is "something crashed" would
 * cost the broker a call to find that out.
 */
export default function SiteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const { t } = useLocale();
  const { wa } = useSettings();

  useEffect(() => {
    // There is no error reporting service wired up yet, so the console is
    // where this lives. `digest` is the only handle that matches a client
    // report to the server-side log — a production `message` is redacted.
    console.error("[site] render failed", {
      digest: error.digest,
      message: error.message,
    });
  }, [error]);

  const enquiryText = t(dict.contact.enquiry);

  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto w-full max-w-7xl px-5 py-28 sm:px-6 lg:py-40">
          <div className="max-w-xl">
            <h1 className="font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-petrol text-balance sm:text-[2.6rem]">
              {t(dict.error.title)}
            </h1>

            <p className="mt-7 text-[0.95rem] leading-[1.75] text-petrol/75">
              {t(dict.error.description)}
            </p>

            <div className="mt-10 h-px w-14 bg-rule" />

            <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => retry()}
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-brand-600 px-7 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:px-9"
              >
                <RotateCw className="size-4" />
                {t(dict.error.retry)}
              </button>

              <a
                href={wa(enquiryText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-3 rounded-xl border border-rule px-9 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-petrol transition-colors duration-300 hover:border-petrol/35 hover:bg-petrol/[0.04]"
              >
                <WhatsAppIcon className="size-[1.1rem] shrink-0" />
                {t(dict.header.whatsappConsult)}
              </a>
            </div>

            {error.digest && (
              // Shown small and last: useless to a visitor, and the only
              // thing that lets the office match a screenshot to a log line.
              <p className="mt-12 font-mono text-[0.7rem] text-petrol/40">
                {error.digest}
              </p>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
