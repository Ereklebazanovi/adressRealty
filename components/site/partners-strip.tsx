"use client";

import Image from "next/image";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { dict } from "@/lib/dictionary";
import type { Partner } from "@/lib/partners";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * The partners that are not developers, as the developers strip is drawn:
 * one rule above and one below, names (or logos) spaced along it, nothing
 * boxed. Hidden entirely while there are none - an empty "Partners" heading
 * says the opposite of what a partners section is for.
 *
 * Logos are shown in greyscale until hovered. Each company's own colours
 * would put five palettes beside the client's one; greyscale keeps the rail
 * in the site's key and still lets the mark be recognised.
 */
export function PartnersStrip({
  partners,
  heading = "section",
}: {
  partners: Partner[];
  /**
   * `section`: the home page's own section, with a heading and a line of
   * description. `inline`: a line inside another section - the tour page's
   * "run together with" - with no section padding of its own.
   */
  heading?: "section" | "inline";
}) {
  const { t } = useLocale();
  if (partners.length === 0) return null;

  // Two columns on a phone rather than one company per row: four partners
  // stacked singly made a screen-tall list of a strip. From `sm` it is a
  // wrapping row again.
  const rail = (
    <div
      className={cn(
        "grid grid-cols-2 items-start gap-x-6 gap-y-8 border-y border-rule py-8",
        "sm:flex sm:flex-wrap sm:items-start sm:justify-center sm:gap-x-14",
        heading === "inline" && "sm:justify-start",
      )}
    >
      {partners.map((partner) => {
        const body = (
          <span className="flex flex-col items-center gap-2 text-center">
            {/* One height for a logo and a wordmark, so the type line under
                each sits on the same baseline along the row. */}
            <span className="flex min-h-9 items-center">
              {partner.logo ? (
                <span className="relative block h-9 w-32">
                  <Image
                    src={partner.logo}
                    alt={partner.name}
                    fill
                    sizes="128px"
                    className="object-contain opacity-80 grayscale transition duration-500 group-hover:opacity-100 group-hover:grayscale-0"
                  />
                </span>
              ) : (
                <span className="text-[0.74rem] font-medium tracking-[0.2em] text-petrol/70 uppercase transition-colors duration-500 group-hover:text-petrol">
                  {partner.name}
                </span>
              )}
            </span>
            {/* Not on the tour page: every partner there is a tour partner,
                and the heading already says so. */}
            {heading === "section" && (
              <span className="text-[0.68rem] tracking-[0.06em] text-petrol/70">
                {t(dict.partners.types[partner.type])}
              </span>
            )}
          </span>
        );
        return partner.url ? (
          <a
            key={partner.id}
            href={partner.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group"
            title={partner.name}
          >
            {body}
          </a>
        ) : (
          <span key={partner.id} className="group">
            {body}
          </span>
        );
      })}
    </div>
  );

  if (heading === "inline") {
    return (
      <div className="mt-12">
        <p className="eyebrow text-petrol/70">{t(dict.partners.tourTitle)}</p>
        <div className="mt-5">{rail}</div>
      </div>
    );
  }

  return (
    <Section id="partners">
      <Reveal className="text-center">
        <span className="eyebrow text-petrol/70">{t(dict.partners.eyebrow)}</span>
        <p className="mx-auto mt-5 max-w-lg text-[0.88rem] leading-relaxed text-petrol/70">
          {t(dict.partners.description)}
        </p>
      </Reveal>
      <Reveal delay={1} className="mt-10">
        {rail}
      </Reveal>
    </Section>
  );
}
