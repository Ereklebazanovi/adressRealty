"use client";

import Link from "next/link";
import { ArrowUpRight, Clock, Phone } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { LeadForm } from "./lead-form";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import type { HomeSection } from "@/lib/pages";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";

/**
 * The plate's heading and paragraph are the office's (the home page in the
 * panel, 2026-09-29); the buttons, hours and form around them are interface.
 */
export function ContactCta({ copy }: { copy: HomeSection<"contact"> }) {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { settings, tel, wa } = useSettings();

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = t(dict.contact.enquiry);

  return (
    <section
      id="contact"
      className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-6 lg:pb-24"
    >
      {/* No bloom, no gradient wash — plain paper, one hairline and a lot of
          air. The type is meant to be the only thing carrying it. */}
      <Reveal className="grain relative isolate overflow-hidden rounded-3xl border border-rule bg-surface px-6 py-14 sm:px-14 sm:py-16 lg:px-20 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow text-brand-600">
            {t(copy.contactEyebrow)}
          </span>

          <h2 className="mt-8 font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-petrol text-balance sm:text-[2.6rem] lg:text-[3rem]">
            {t(copy.contactTitle)}
          </h2>

          <p className="mx-auto mt-7 max-w-lg text-[0.95rem] leading-[1.75] text-petrol/75">
            {t(copy.contactLead)}
          </p>

          <div className="mx-auto mt-12 h-px w-14 bg-rule" />

          <div className="mt-12 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <a
              href={wa(enquiryText)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                captureLead({
                  channel: "whatsapp",
                  placement: "contact_section",
                  message: enquiryText,
                })
              }
              className="group inline-flex items-center justify-center gap-3 rounded-xl bg-brand-600 px-7 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:px-9"
            >
              <WhatsAppIcon className="size-[1.1rem] shrink-0" />
              {t(dict.header.whatsappConsult)}
              <ArrowUpRight className="hidden size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:block" />
            </a>

            <a
              href={tel}
              onClick={() =>
                captureLead({ channel: "call", placement: "contact_section" })
              }
              className="inline-flex items-center justify-center gap-3 rounded-xl border border-rule px-9 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-petrol transition-colors duration-300 hover:border-petrol/35 hover:bg-petrol/[0.04]"
            >
              <Phone className="size-4" />
              {settings.phoneDisplay}
            </a>
          </div>

          <p className="mt-10 inline-flex items-center gap-2 text-[0.78rem] text-petrol/70">
            <Clock className="size-3.5" />
            {t(dict.contact.hours)}
          </p>

          {/* The plate offers the two channels this audience uses; the route
              behind this link has the rest — the second sales line, email,
              the office map — for the visitor who wants to see all of it. */}
          <p className="mt-7">
            <Link
              href={`/${locale}/contact`}
              className="group inline-flex items-center gap-2 text-[0.8rem] text-brand-700 transition-colors hover:text-brand-600"
            >
              {t(dict.contact.readMore)}
              <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </p>
        </div>
      </Reveal>

      {/*
       * The third route, under the two that were already here.
       *
       * Order is the argument: this audience is WhatsApp-native, so the plate
       * above keeps the position it earned. The form is for the visitor those
       * two buttons were never going to reach — at a desk, on a work machine,
       * or unwilling to hand a WhatsApp identity to a company they have not
       * met. It is a second card rather than another row inside the first
       * because it says something different and needs its own heading to say
       * it; folding it in would have meant two titles in one plate.
       */}
      <Reveal delay={1} className="mx-auto mt-5 max-w-2xl">
        <LeadForm placement="contact_section" />
      </Reveal>
    </section>
  );
}
