"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { WordReveal } from "./word-reveal";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The parts arrive in the order you would draw them: the rule extends, the
 * label appears at its end, the title lifts in word by word, the description
 * settles last.
 *
 * This replaces a single fade-and-rise on the whole block. One block moving
 * as one object reads as a slide transition; the same content arriving in
 * sequence reads as composition.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Title = "h2",
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  /**
   * `h1` when this is the first heading of a page of its own - the
   * catalogue, the tour, contact. Those pages had no h1 at all until
   * 2026-09-27, because this component only ever drew an h2, and they are
   * the pages the advertising lands on. Same look either way.
   */
  as?: "h1" | "h2";
  className?: string;
}) {
  const reduce = useReducedMotion();
  const viewport = { once: true, amount: 0.3 } as const;

  return (
    <div className={cn("max-w-2xl", className)}>
      <div className="flex items-center gap-4">
        <motion.span
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={viewport}
          transition={{ duration: 0.7, ease: EASE }}
          className="h-px w-12 origin-left bg-brand-600"
        />
        <motion.span
          initial={reduce ? false : { opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={viewport}
          transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
          className="eyebrow text-brand-600"
        >
          {eyebrow}
        </motion.span>
      </div>

      <Title className="mt-5 font-display text-[1.9rem] leading-[1.18] font-medium tracking-[-0.01em] text-balance text-petrol sm:text-4xl lg:text-[2.75rem]">
        <WordReveal text={title} delay={0.18} />
      </Title>

      {description && (
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.75, delay: 0.42, ease: EASE }}
          className="mt-5 text-[0.95rem] leading-[1.75] text-petrol/75"
        >
          {description}
        </motion.p>
      )}
    </div>
  );
}
