"use client";

import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict, fill } from "@/lib/dictionary";
import { nav, site } from "@/lib/site";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";

export function SiteFooter() {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { settings, tel, telAlt, mailto, wa } = useSettings();

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = t(dict.contact.enquiry);

  return (
    <footer className="border-t border-rule bg-surface-2">
      <div className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-6 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1.2fr]">
          <div>
            <Logo markSize={42} />
            <p className="mt-6 max-w-sm text-[0.85rem] leading-relaxed text-petrol/70">
              {t(dict.footer.about)}
            </p>
          </div>

          <nav className="flex flex-col gap-3.5">
            <p className="eyebrow mb-1.5 text-petrol/70">
              {t(dict.footer.navHeading)}
            </p>
            {nav.map((item) => (
              <Link
                key={item.href}
                href={`/${locale}${item.href}`}
                className="w-fit text-[0.85rem] text-petrol/75 transition-colors hover:text-brand-600"
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>

          <div className="flex flex-col gap-3.5">
            <p className="eyebrow mb-1.5 text-petrol/70">
              {t(dict.footer.contactHeading)}
            </p>

            <a
              href={tel}
              onClick={() =>
                captureLead({ channel: "call", placement: "footer" })
              }
              className="inline-flex w-fit items-center gap-2.5 text-[0.85rem] text-petrol/75 transition-colors hover:text-brand-600"
            >
              <Phone className="size-3.5 shrink-0" />
              {settings.phoneIntl}
            </a>

            {/* The second sales line, and only when there is one. */}
            {telAlt && (
              <a
                href={telAlt}
                onClick={() =>
                  captureLead({ channel: "call", placement: "footer" })
                }
                className="inline-flex w-fit items-center gap-2.5 text-[0.85rem] text-petrol/75 transition-colors hover:text-brand-600"
              >
                <Phone className="size-3.5 shrink-0" />
                {settings.phoneAltIntl}
              </a>
            )}

            <a
              href={wa(enquiryText)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                captureLead({
                  channel: "whatsapp",
                  placement: "footer",
                  message: enquiryText,
                })
              }
              className="inline-flex w-fit items-center gap-2.5 text-[0.85rem] text-petrol/75 transition-colors hover:text-brand-600"
            >
              <WhatsAppIcon className="size-3.5 shrink-0" />
              WhatsApp
            </a>

            <a
              href={mailto}
              onClick={() =>
                captureLead({ channel: "email", placement: "footer" })
              }
              className="inline-flex w-fit items-center gap-2.5 text-[0.85rem] text-petrol/75 transition-colors hover:text-brand-600"
            >
              <Mail className="size-3.5 shrink-0" />
              {settings.email}
            </a>

            <p className="inline-flex items-center gap-2.5 text-[0.85rem] text-petrol/70">
              <MapPin className="size-3.5 shrink-0" />
              {t(dict.footer.location)}
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-col-reverse gap-4 border-t border-rule pt-7 sm:flex-row sm:items-center sm:justify-between">
          {/* The page is prerendered at build time, so the year can differ from
              the visitor's clock across a New Year boundary. */}
          <p className="text-[0.75rem] text-petrol/70" suppressHydrationWarning>
            {fill(t(dict.footer.rights), { year: new Date().getFullYear() })}
          </p>
          <p className="text-[0.75rem] tracking-[0.12em] text-petrol/70">
            {site.domain}
          </p>
        </div>
      </div>
    </footer>
  );
}
