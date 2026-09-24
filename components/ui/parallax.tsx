"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * Drifts its child against the page scroll.
 *
 * The inner layer is deliberately 20% taller than the frame and starts
 * centred, so a ±8% drift can never expose an edge. Distances are expressed
 * as percentages rather than pixels for the same reason — a fixed 60px looks
 * right on a tall hero and tears a short card.
 */
export function Parallax({
  children,
  className,
  amount = 8,
}: {
  children: ReactNode;
  className?: string;
  /** Drift in percent of the inner layer's height, each direction. */
  amount?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    [`-${amount}%`, `${amount}%`],
  );

  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      <motion.div
        style={reduce ? undefined : { y }}
        className="absolute inset-x-0 -inset-y-[10%]"
      >
        {children}
      </motion.div>
    </div>
  );
}
