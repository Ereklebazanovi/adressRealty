"use client";

import { Clock, Mail, Phone } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { LeadForm } from "./lead-form";
import { OfficeMap } from "./office-map";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";

/**
 * Everything the office can be reached by.
 *
 * Both phone lines are listed and both are dialable. The office runs two sales
 * numbers and a page that prints one of them is a page that sends half the
 * callers to a line that may already be busy — `phoneAltIntl` is optional in
 * settings, so the second row appears only while there is a second number.
 *
 * The form is `LeadForm` unchanged. This is the route that exists to be
 * contacted, so the visitor who will not open WhatsApp gets the same two-field
 * ask as on the home page rather than a longer one.
 */
export function ContactDetails() {
  const { t } = useLocale();
  const captureLead = useLeadCapture();
  const { settings, tel, telAlt, mailto, wa } = useSettings();

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = t(dict.contact.enquiry);

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-6 lg:py-16">
      <SectionHeading
        eyebrow={t(dict.contact.eyebrow)}
        title={t(dict.contact.pageTitle)}
        description={t(dict.contact.pageDescription)}
        // Only ever the /contact page, and this its title.
        as="h1"
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="flex flex-col gap-10">
          <Reveal>
            <p className="eyebrow text-petrol/70">
              {t(dict.contact.linesHeading)}
            </p>

            <div className="mt-6 flex flex-col gap-px overflow-hidden rounded-2xl border border-rule bg-rule">
              <Channel
                icon={<Phone className="size-4" />}
                href={tel}
                value={settings.phoneIntl}
                onClick={() =>
                  captureLead({ channel: "call", placement: "contact_section" })
                }
              />

              {telAlt && (
                <Channel
                  icon={<Phone className="size-4" />}
                  href={telAlt}
                  value={settings.phoneAltIntl}
                  onClick={() =>
                    captureLead({
                      channel: "call",
                      placement: "contact_section",
                    })
                  }
                />
              )}

              <Channel
                icon={<WhatsAppIcon className="size-4" />}
                href={wa(enquiryText)}
                value={t(dict.header.whatsappConsult)}
                external
                onClick={() =>
                  captureLead({
                    channel: "whatsapp",
                    placement: "contact_section",
                    message: enquiryText,
                  })
                }
              />

              <Channel
                icon={<Mail className="size-4" />}
                href={mailto}
                value={settings.email}
                onClick={() =>
                  captureLead({ channel: "email", placement: "contact_section" })
                }
              />
            </div>

            <p className="mt-6 inline-flex items-center gap-2 text-[0.8rem] text-petrol/70">
              <Clock className="size-3.5 shrink-0 text-brand-600" />
              {t(dict.contact.hours)}
            </p>
          </Reveal>

          <Reveal delay={1}>
            <p className="eyebrow text-petrol/70">
              {t(dict.contact.officeHeading)}
            </p>
            <div className="mt-6">
              <OfficeMap />
            </div>
          </Reveal>
        </div>

        <Reveal delay={2}>
          <LeadForm placement="contact_section" />
        </Reveal>
      </div>
    </div>
  );
}

/** One row of the contact list: an icon, a value, and the link it opens. */
function Channel({
  icon,
  href,
  value,
  external = false,
  onClick,
}: {
  icon: React.ReactNode;
  href: string;
  value: string;
  external?: boolean;
  onClick: () => void;
}) {
  return (
    <a
      href={href}
      onClick={onClick}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer" }
        : undefined)}
      className="flex items-center gap-4 bg-surface px-6 py-5 transition-colors duration-300 hover:bg-surface-2"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-brand-600">
        {icon}
      </span>
      <span className="text-[0.92rem] text-petrol">{value}</span>
    </a>
  );
}
