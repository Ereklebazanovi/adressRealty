"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowDown } from "lucide-react";
import { SearchBar } from "./search-bar";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

/**
 * Shown while the video buffers, and in place of it under reduced motion.
 * Pulled from frame 45 of the footage itself rather than from stock, so the
 * swap to video is invisible and the first paint costs no third-party request.
 */
const POSTER = "/hero-poster.jpg";

export function Hero() {
  const { t } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  // The plate drifts and swells very slightly as it leaves; scaling rather
  // than only translating means the frame edges can never be exposed.
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  const fade = useTransform(scrollYProgress, [0, 0.85], [1, 0.35]);

  const heroStats = [
    { value: "0%", label: t(dict.hero.statCommission) },
    { value: "150+", label: t(dict.hero.statUnits) },
    { value: "12+", label: t(dict.hero.statDevelopers) },
  ];

  return (
    <section
      ref={ref}
      className="relative isolate flex min-h-[88svh] flex-col justify-end overflow-hidden"
    >
      {/*
       * A fixed dark plate. Everything inside it is set in white in BOTH
       * themes on purpose — the footage does not change with the toggle, so
       * neither can the type that sits on it. Theme tokens stop at the edge
       * of this section.
       */}
      <motion.div
        style={reduce ? undefined : { scale, y }}
        className="absolute inset-0 -z-20 bg-plate"
      >
        <video
          // Muted + playsInline are what make mobile browsers allow autoplay
          // at all; autoplay itself is withheld under reduced motion, which
          // leaves the poster frame standing in for the footage.
          autoPlay={!reduce}
          loop
          muted
          playsInline
          preload="metadata"
          poster={POSTER}
          aria-hidden="true"
          tabIndex={-1}
          className="size-full object-cover object-center"
          src="/heroVideo.mp4"
        />
      </motion.div>

      {/* Two washes: a vertical fade that seats the copy top and bottom, and
          a corner vignette. The middle band stays near-clear so the footage
          keeps its motion. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-plate/80 via-plate/20 to-plate/90" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(115%_85%_at_50%_42%,transparent_28%,rgba(4,8,8,0.62)_100%)]" />

      <motion.div
        style={reduce ? undefined : { opacity: fade }}
        className="mx-auto w-full max-w-7xl px-5 pt-32 pb-14 sm:px-6 sm:pb-16 lg:pb-20"
      >
        <div className="flex items-center gap-3.5">
          <span className="h-px w-10 shrink-0 bg-brand-300" />
          <span className="eyebrow text-brand-100">
            {t(dict.hero.eyebrow)}
            <span className="hidden sm:inline">
              {" "}· {t(dict.hero.eyebrowPlaces)}
            </span>
          </span>
        </div>

        {/*
         * Monumental rather than uppercase. The reference sets its headlines
         * in bold caps, but Georgian has no uppercase — text-transform would
         * leave four locales shouting and one not. Weight, size and tight
         * tracking carry the same architectural register in all five.
         */}
        <h1 className="mt-7 max-w-4xl font-sans text-[2.45rem] leading-[1.02] font-bold tracking-[-0.035em] text-balance text-white sm:text-[3.6rem] lg:text-[4.6rem]">
          {t(dict.hero.title)}
        </h1>

        <p className="mt-7 max-w-xl text-[0.95rem] leading-[1.75] text-white/75">
          {t(dict.hero.subtitle)}
        </p>

        <dl className="mt-9 grid grid-cols-3 gap-x-4 border-t border-white/20 pt-7 sm:mt-11 sm:gap-x-8">
          {heroStats.map((stat, i) => (
            <div
              key={stat.label}
              className={cn(i > 0 && "border-l border-white/20 pl-4 sm:pl-8")}
            >
              <dt className="sr-only">{stat.label}</dt>
              <dd>
                <span className="block font-sans text-[1.7rem] leading-none font-bold tracking-[-0.02em] text-white tabular-nums sm:text-[2.1rem]">
                  {stat.value}
                </span>
                <span className="mt-2.5 block text-[0.7rem] leading-[1.45] text-white/70 sm:text-[0.74rem]">
                  {stat.label}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 lg:mt-12">
          <SearchBar onDark />
        </div>

        <a
          href="#projects"
          className="mt-9 hidden items-center gap-3 text-[0.72rem] tracking-[0.2em] text-white/60 uppercase transition-colors hover:text-white lg:inline-flex"
        >
          <ArrowDown className="size-3.5 animate-bounce" />
          {t(dict.hero.scrollCta)}
        </a>
      </motion.div>
    </section>
  );
}
