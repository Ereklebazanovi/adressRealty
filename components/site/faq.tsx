"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Plus } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { useLocale } from "./locale-context";
import type { HomeSection } from "@/lib/pages";
import { cn } from "@/lib/utils";

/**
 * The investor FAQ.
 *
 * ## Why it sits immediately above the contact section
 *
 * These four questions are not curiosity, they are the objections that stop
 * an enquiry from being sent. A buyer in Baku who is not sure a foreigner may
 * even hold title, or who assumes they must fly in to sign, does not write to
 * ask — they close the tab. Answering all four in the last screen before the
 * form is the whole point of the placement.
 *
 * ## Why an accordion rather than four paragraphs
 *
 * The questions are doing most of the work. Seeing "Can a foreign citizen buy
 * property in Georgia?" already tells a visitor the answer is yes and that
 * this agency has dealt with it before; the paragraph underneath is for the
 * one in four who wants the mechanism. Four open paragraphs would bury the
 * headings that carry the argument.
 *
 * The first is open on arrival, so the answers are visibly substantial rather
 * than looking like a row of empty rules.
 */

/** `copy`: the office's questions since 2026-09-29 (the home page in the panel). */
export function Faq({ copy }: { copy: HomeSection<"faq"> }) {
  const { t } = useLocale();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);

  return (
    <section className="border-t border-rule">
      <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-20">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          {/* Heading in its own column so the answers keep a readable measure
              instead of running the full width of the page. */}
          <Reveal>
            <div className="flex items-center gap-3.5">
              <span className="h-px w-10 shrink-0 bg-brand-600" />
              <span className="eyebrow text-brand-600">
                {t(copy.faqEyebrow)}
              </span>
            </div>
            <h2 className="mt-7 font-display text-[1.7rem] leading-[1.16] font-medium text-petrol text-balance sm:text-[2.1rem]">
              {t(copy.faqTitle)}
            </h2>
          </Reveal>

          <Reveal delay={1}>
            <dl className="border-t border-rule">
              {copy.faq.map((entry, index) => {
                const expanded = open === index;
                return (
                  <div key={index} className="border-b border-rule">
                    <dt>
                      <button
                        type="button"
                        // Collapsing an open row is allowed: a visitor who has
                        // read it should be able to get the list back.
                        onClick={() => setOpen(expanded ? -1 : index)}
                        aria-expanded={expanded}
                        className="group flex w-full items-start justify-between gap-6 py-6 text-left"
                      >
                        <span
                          className={cn(
                            "font-display text-[1.05rem] leading-snug transition-colors duration-300 sm:text-[1.15rem]",
                            expanded
                              ? "text-brand-700"
                              : "text-petrol group-hover:text-brand-700",
                          )}
                        >
                          {t(entry.title)}
                        </span>
                        <span
                          aria-hidden
                          className={cn(
                            "mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border transition-all duration-400",
                            expanded
                              ? "rotate-45 border-brand-600/45 text-brand-600"
                              : "border-rule text-petrol/55 group-hover:border-petrol/30",
                          )}
                        >
                          <Plus className="size-3.5" />
                        </span>
                      </button>
                    </dt>

                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.dd
                          // Animating to `auto` rather than a fixed height: the
                          // answers differ in length across five languages and
                          // any measurement here would be wrong in four of them.
                          initial={reduce ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={reduce ? undefined : { height: 0, opacity: 0 }}
                          transition={{
                            duration: 0.42,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <p className="max-w-2xl pr-12 pb-7 text-[0.9rem] leading-[1.8] text-petrol/75">
                            {t(entry.body)}
                          </p>
                        </motion.dd>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </dl>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
