"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { LocalizedBlock } from "@/lib/pages";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * Columns per figure count, written out whole: Tailwind v4 finds classes by
 * scanning source text, so a composed `sm:grid-cols-${n}` would produce
 * nothing in the stylesheet. Capped at four by `MAX_HOME_STATS`.
 */
const COLUMNS: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
};

/**
 * The headline figures, lifted out of the hero.
 *
 * On the video plate they were the fourth stacked block in a column that also
 * held an eyebrow, a display headline, a paragraph and the search bar — no two
 * of which had room to separate. On the page ground they get a band of their
 * own, which is also where a figure belongs on an editorial layout: stated
 * plainly, on paper, at size.
 *
 * The figures are the office's since 2026-09-29 (`stats` on the home page in
 * the panel): a value and what it counts. An emptied list hides the band
 * rather than leaving a ruled strip with nothing in it.
 */
export function StatsBand({ stats }: { stats: LocalizedBlock[] }) {
  const { t } = useLocale();
  const reduce = useReducedMotion();

  if (stats.length === 0) return null;

  return (
    <section className="border-b border-rule bg-surface-2">
      <div className="mx-auto w-full max-w-7xl px-5 pt-4 sm:px-6 sm:pt-8 lg:pt-10">
        <dl
          className={cn(
            "grid divide-y divide-rule sm:divide-x sm:divide-y-0",
            COLUMNS[stats.length],
          )}
        >
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={reduce ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{
                duration: 0.75,
                delay: i * 0.09,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="py-10 sm:px-8 sm:py-14 sm:first:pl-0 sm:last:pr-0 lg:py-16"
            >
              <dt className="eyebrow text-petrol/70">{t(stat.body)}</dt>
              <dd className="mt-4 font-display text-[2.6rem] leading-none font-normal text-petrol tabular-nums sm:text-[3.2rem] lg:text-[3.8rem]">
                {t(stat.title)}
              </dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}
