"use client";

import { motion, type Variants } from "motion/react";
import type { ReactNode } from "react";

const variants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Stagger helper — each step adds 80ms. */
  delay?: number;
  as?: "div" | "section" | "li" | "article" | "header";
};

/**
 * Soft fade-and-rise on first scroll into view. Respects reduced motion
 * through Motion's global reduced-motion handling of transforms.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
}: RevealProps) {
  const Component = motion[as];

  return (
    <Component
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      transition={{
        duration: 0.7,
        delay: delay * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </Component>
  );
}
