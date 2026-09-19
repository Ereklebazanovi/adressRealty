"use client";

import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { developers } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";

/**
 * The partner developers, as a wordmark rail.
 *
 * ## Why not the bordered grid it was
 *
 * Six cells in a hairline grid, each a box around a name. A partner list is
 * the one place on a site where names are supposed to sit on the paper and be
 * read across, the way a masthead or a sponsor line does — boxing each one
 * turns a row of names into a table of nothing, and it was the third grid of
 * bordered cells in four screens.
 *
 * One rule above and below, names spaced along it. Nothing else: no
 * background, no cell borders, no hover fill. The names are placeholders until
 * the agency confirms each partnership (see `lib/data.ts`), and set like this
 * they read as a list of companies rather than as logos the site does not have.
 */
export function DevelopersStrip() {
  const { t } = useLocale();

  return (
    <Section id="developers">
      <Reveal className="text-center">
        <span className="eyebrow text-petrol/70">
          {t(dict.developers.eyebrow)}
        </span>
        <p className="mx-auto mt-5 max-w-lg text-[0.88rem] leading-relaxed text-petrol/70">
          {t(dict.developers.description)}
        </p>
      </Reveal>

      <Reveal
        delay={1}
        className="mt-10 flex flex-wrap items-center justify-center gap-x-10 gap-y-6 border-y border-rule py-8 sm:gap-x-14 lg:gap-x-16"
      >
        {developers.map((name) => (
          <span
            key={name}
            className="text-[0.74rem] font-medium tracking-[0.2em] text-petrol/55 transition-colors duration-500 hover:text-petrol"
          >
            {name}
          </span>
        ))}
      </Reveal>
    </Section>
  );
}
