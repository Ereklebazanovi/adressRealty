"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** The mark's own curve, stretched into a tall rail. */
const RAIL_PATH =
  "M14 4 C 30 40, 30 96, 14 132 C -2 168, -2 224, 14 260 C 30 296, 30 352, 14 388";

/**
 * Reading progress drawn as the logo's curve completing.
 *
 * The same gesture as the intro, carried through the whole page: the stroke
 * fills as you scroll and a control point rides the path ahead of it. Desktop
 * only — on a phone it would compete with the content for the left margin
 * that does not exist there.
 *
 * From 1400px, not 2xl (1536): the content is max-w-7xl (1280px), so a
 * 1440px laptop already has an 80px margin, and the rail needs 48. At 2xl it
 * missed every MacBook, and the founders asked where it had gone (2026-10-01)
 * after seeing it on a larger screen. Below 1400 the margin closes and the
 * rail would sit on the copy.
 */
export function ScrollRail() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();

  const offset = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const rideDistance = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const nodeOpacity = useTransform(
    scrollYProgress,
    [0, 0.02, 0.98, 1],
    [0, 1, 1, 0],
  );

  if (reduce) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-1/2 left-5 z-30 hidden -translate-y-1/2 min-[1400px]:block"
    >
      <svg
        width="28"
        height="392"
        viewBox="0 0 28 392"
        fill="none"
        className="overflow-visible"
      >
        {/* The untravelled remainder, at guide strength. */}
        <path
          d={RAIL_PATH}
          stroke="currentColor"
          className="text-petrol/15"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <motion.path
          d={RAIL_PATH}
          stroke="currentColor"
          className="text-brand-600"
          strokeWidth="2"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          style={{ strokeDashoffset: offset }}
        />
        {/* offset-path puts the node exactly on the curve; where a browser
            does not support it the dot simply rests at the start. */}
        <motion.circle
          r="3.5"
          className="fill-brand-600"
          style={{
            offsetPath: `path("${RAIL_PATH}")`,
            offsetDistance: rideDistance,
            offsetRotate: "0deg",
            opacity: nodeOpacity,
          }}
        />
      </svg>
    </div>
  );
}
