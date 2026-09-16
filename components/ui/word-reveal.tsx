"use client";

import { Fragment } from "react";
import { motion, useReducedMotion } from "motion/react";

type WordRevealProps = {
  text: string;
  className?: string;
  /** Seconds before the first word moves. */
  delay?: number;
  /** Seconds between consecutive words. */
  stagger?: number;
  /** Play on mount rather than when scrolled into view. */
  immediate?: boolean;
};

/**
 * Lifts a heading in word by word from behind a mask.
 *
 * The space between words is a real text node *outside* each mask, not a
 * non-breaking space inside it — otherwise the line could never wrap, which
 * on a five-language site breaks the longest locale first.
 *
 * The mask carries a little bottom padding pulled back by an equal negative
 * margin: without it `overflow-hidden` clips descenders, and Georgian ღ ჳ
 * and Cyrillic д lose their tails.
 */
export function WordReveal({
  text,
  className,
  delay = 0,
  stagger = 0.045,
  immediate = false,
}: WordRevealProps) {
  const reduce = useReducedMotion();
  const words = text.split(" ");

  if (reduce) return <span className={className}>{text}</span>;

  const motionProps = immediate
    ? { animate: { y: "0%" } }
    : {
        whileInView: { y: "0%" },
        viewport: { once: true, amount: 0.25 } as const,
      };

  return (
    <span className={className}>
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <span className="inline-block overflow-hidden pb-[0.14em] align-bottom -mb-[0.14em]">
            <motion.span
              className="inline-block"
              initial={{ y: "115%" }}
              {...motionProps}
              transition={{
                duration: 0.85,
                delay: delay + i * stagger,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {word}
            </motion.span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
