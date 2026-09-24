"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";

/**
 * The three headline figures, lifted out of the hero.
 *
 * On the video plate they were the fourth stacked block in a column that also
 * held an eyebrow, a display headline, a paragraph and the search bar — no two
 * of which had room to separate. On the page ground they get a band of their
 * own, which is also where a figure belongs on an editorial layout: stated
 * plainly, on paper, at size.
 */
export function StatsBand() {
  const { t } = useLocale();
  const reduce = useReducedMotion();

  const stats = [
    { value: "0%", label: t(dict.hero.statCommission) },
    { value: "150+", label: t(dict.hero.statUnits) },
    { value: "12+", label: t(dict.hero.statDevelopers) },
  ];

  return (
    <section className="border-b border-rule bg-surface-2">
      <div className="mx-auto w-full max-w-7xl px-5 pt-4 sm:px-6 sm:pt-8 lg:pt-10">
        <dl className="grid divide-y divide-rule sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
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
              <dt className="eyebrow text-petrol/70">{stat.label}</dt>
              <dd className="mt-4 font-display text-[2.6rem] leading-none font-normal text-petrol tabular-nums sm:text-[3.2rem] lg:text-[3.8rem]">
                {stat.value}
              </dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}
