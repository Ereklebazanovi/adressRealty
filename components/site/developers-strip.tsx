"use client";

import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { MIN_DEVELOPERS_SHOWN } from "@/lib/developers";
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
 * background, no cell borders, no hover fill.
 *
 * ## Where the names come from
 *
 * The portfolio, through `developersOf` - see `lib/developers.ts` for why the
 * hardcoded list went. The rail wraps, so a longer portfolio adds a line of
 * names rather than a scrollbar. Set in capitals by CSS, not in the data, so
 * a broker types the name as the company writes it.
 */
export function DevelopersStrip({ developers }: { developers: string[] }) {
  const { t } = useLocale();

  if (developers.length < MIN_DEVELOPERS_SHOWN) return null;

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
            className="text-[0.74rem] font-medium tracking-[0.2em] text-petrol/55 uppercase transition-colors duration-500 hover:text-petrol"
          >
            {name}
          </span>
        ))}
      </Reveal>
    </Section>
  );
}
