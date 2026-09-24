"use client";

import { Fragment } from "react";
import { motion, type Variants } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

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
 * ## One observer on the container, not one per word
 *
 * This used to put `whileInView` on each word's inner span — the element that
 * starts translated 115% down, inside a parent that clips. That can never
 * fire. An IntersectionObserver's rectangle is clipped by every ancestor with
 * `overflow: hidden`, and a word pushed entirely below its own mask has no
 * visible area to intersect with, at any scroll position, forever. Measured on
 * the built site: every word on every section heading sat at
 * `matrix(1, 0, 0, 1, 0, 59.69)` — the initial value, never animated — so the
 * title of every section on the site was invisible and the page read as a
 * stack of empty boxes with the body copy floating under them.
 *
 * So the trigger lives on the outer span, which is neither transformed nor
 * clipped, and the words follow it through variants. One observer per heading
 * rather than one per word, and it cannot be defeated by its own animation.
 *
 * ## Two details that are load-bearing
 *
 * The space between words is a real text node *outside* each mask, not a
 * non-breaking space inside it — otherwise the line could never wrap, which on
 * a five-language site breaks the longest locale first.
 *
 * The mask carries a little bottom padding pulled back by an equal negative
 * margin: without it `overflow-hidden` clips descenders, and Georgian ღ ჳ and
 * Cyrillic д lose their tails.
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

  const container: Variants = {
    hidden: {},
    visible: {
      transition: { delayChildren: delay, staggerChildren: stagger },
    },
  };

  const word: Variants = {
    hidden: { y: "115%" },
    visible: {
      y: "0%",
      transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <motion.span
      className={className}
      variants={container}
      initial="hidden"
      {...(immediate
        ? { animate: "visible" }
        : {
            whileInView: "visible",
            viewport: { once: true, amount: 0.2 },
          })}
    >
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          <span className="inline-block overflow-hidden pb-[0.14em] align-bottom -mb-[0.14em]">
            <motion.span className="inline-block" variants={word}>
              {w}
            </motion.span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </motion.span>
  );
}
