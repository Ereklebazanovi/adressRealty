"use client";

import { Bitcoin, LineChart, Percent, Scale, Tag } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section, SectionInner } from "@/components/ui/section";
import { Reveal } from "@/components/ui/reveal";
import { advantages } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";

const icons = {
  percent: Percent,
  tag: Tag,
  scale: Scale,
  chart: LineChart,
  crypto: Bitcoin,
} as const;

/**
 * Why the agency, and the figures behind it.
 *
 * ## Why this stopped being a grid of cards
 *
 * It was five bordered cells in a hairline grid, and the fifth had to span two
 * columns so the last row was not half a cell of bare gap colour. Boxes in
 * boxes: a bordered section holding bordered cards holding bordered icon
 * chips, which is the look the client called out by name. It also fought the
 * page — the tour section three screens down already reads as one designed
 * thing, because it is a ruled spine with numerals on it rather than a set of
 * containers.
 *
 * So the advantages are an editorial list now: a numeral, a rule, and the
 * claim. Nothing is boxed, the count no longer changes the layout, and a sixth
 * advantage needs no decision about spans. The eye runs down one column of
 * figures instead of scanning a grid for where to start.
 *
 * ## Why the figures are not here any more
 *
 * This section closed on four numbers - 0%, 12+, 150+, 100% - and three of
 * them were already stated by `StatsBand`, two screens up, directly under the
 * hero. Read twice on one page, the second set stopped being evidence and
 * became filler. The fourth, "100% legal support", is advantage three in this
 * very list, in words. So the band keeps the figures and this section keeps
 * the argument, and the home page is a screen shorter on a phone.
 */
export function WhyUs() {
  const { t } = useLocale();

  return (
    <Section id="investment" bleed className="border-y border-rule bg-surface-2">
      <SectionInner>
        <SectionHeading
          eyebrow={t(dict.why.eyebrow)}
          title={t(dict.why.title)}
          description={t(dict.why.description)}
        />

        <ol className="mt-12 lg:mt-14">
          {advantages.map((item, index) => {
            const Icon = icons[item.icon];

            return (
              <Reveal
                key={item.icon}
                as="li"
                delay={index}
                className="group grid grid-cols-[auto_1fr] gap-x-5 border-t border-rule py-6 sm:grid-cols-[auto_auto_1fr] sm:gap-x-7 sm:py-7"
              >
                {/*
                 * The index is set in the display face at a size that makes it
                 * a mark on the page rather than a label — this is the one
                 * place a Didone numeral gets to be large, and it is what
                 * carries the rhythm down the list.
                 */}
                <span className="font-display text-[1.6rem] leading-none text-brand-600/55 tabular-nums transition-colors duration-500 group-hover:text-brand-600 sm:text-[2rem]">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span className="hidden text-petrol/35 transition-colors duration-500 group-hover:text-brand-600 sm:block">
                  <Icon className="size-5" />
                </span>

                <div className="col-start-2 row-start-1 sm:col-start-3">
                  <h3 className="font-display text-[1.35rem] leading-snug text-petrol sm:text-[1.55rem]">
                    {t(item.title)}
                  </h3>
                  <p className="mt-3 max-w-2xl text-[0.88rem] leading-relaxed text-petrol/70">
                    {t(item.body)}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </ol>

        {/* The closing rule under the last item, so the list reads as a table
            of contents rather than as rows that ran out. */}
        <div className="border-t border-rule" />
      </SectionInner>
    </Section>
  );
}
