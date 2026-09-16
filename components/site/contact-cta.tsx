"use client";

import { ArrowUpRight, Clock, Phone } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { site, whatsappLink } from "@/lib/site";
import { useLocale } from "./locale-context";

export function ContactCta() {
  const { t } = useLocale();

  return (
    <section
      id="contact"
      className="mx-auto w-full max-w-7xl px-5 pb-24 sm:px-6 lg:pb-32"
    >
      {/* No bloom, no gradient wash — a plain deep surface, one hairline and
          a lot of air. The type is meant to be the only thing carrying it. */}
      <Reveal className="grain relative isolate overflow-hidden rounded-3xl border border-white/10 bg-ink-850 px-6 py-20 sm:px-14 sm:py-24 lg:px-20 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow text-brand-200/80">
            {t(dict.contact.eyebrow)}
          </span>

          <h2 className="mt-8 font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-white text-balance sm:text-[2.6rem] lg:text-[3rem]">
            {t(dict.contact.title)}
          </h2>

          <p className="mx-auto mt-7 max-w-lg text-[0.95rem] leading-[1.75] text-white/55">
            {t(dict.contact.description)}
          </p>

          <div className="mx-auto mt-12 h-px w-14 bg-white/15" />

          <div className="mt-12 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <a
              href={whatsappLink(t(dict.contact.enquiry))}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-center gap-3 rounded-xl bg-brand-500 px-7 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-cream ring-1 ring-white/10 ring-inset transition-colors duration-300 hover:bg-brand-400 sm:px-9"
            >
              <WhatsAppIcon className="size-[1.1rem] shrink-0" />
              {t(dict.header.whatsappConsult)}
              <ArrowUpRight className="hidden size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:block" />
            </a>

            <a
              href={site.phoneHref}
              className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/14 px-9 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-white/90 transition-colors duration-300 hover:border-white/30 hover:bg-white/[0.04]"
            >
              <Phone className="size-4" />
              {site.phoneDisplay}
            </a>
          </div>

          <p className="mt-10 inline-flex items-center gap-2 text-[0.78rem] text-white/45">
            <Clock className="size-3.5" />
            {t(dict.contact.hours)}
          </p>
        </div>
      </Reveal>
    </section>
  );
}
