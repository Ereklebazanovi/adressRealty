"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowDown } from "lucide-react";
import { WordReveal } from "@/components/ui/word-reveal";
import { SearchBar } from "./search-bar";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";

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

  return (
    <section
      ref={ref}
      className="relative isolate flex min-h-[94svh] flex-col justify-end overflow-hidden"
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

      {/*
       * The plate resolves to black at its own bottom edge rather than
       * blending into the page. Dark-over-dark keeps the footage clean the
       * whole way down; the boundary with the page below is then a cut, the
       * way a shot ends in film, instead of a smear between two grounds that
       * cannot mix.
       *
       * Stops rather than the three-stop shorthand, so the middle band can
       * stay near-clear for the footage while the last third drives hard to
       * opaque.
       */}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgba(4,8,8,0.85)_0%,rgba(4,8,8,0.14)_38%,rgba(4,8,8,0.42)_70%,rgba(4,8,8,0.99)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(115%_85%_at_50%_42%,transparent_28%,rgba(4,8,8,0.62)_100%)]" />

      {/*
       * The hero carries four things and nothing else. The three figures that
       * used to sit here moved into their own band below: stacked with the
       * headline they left no air between any two elements, which is what
       * made the whole plate feel crowded rather than cinematic.
       */}
      <motion.div
        style={reduce ? undefined : { opacity: fade }}
        className="mx-auto w-full max-w-7xl px-5 pt-40 pb-20 sm:px-6 sm:pb-24 lg:pb-28"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.15 }}
          className="flex items-center gap-4"
        >
          <span className="h-px w-12 shrink-0 bg-brand-300" />
          <span className="eyebrow text-brand-100">
            {t(dict.hero.eyebrow)}
            <span className="hidden sm:inline">
              {" "}· {t(dict.hero.eyebrowPlaces)}
            </span>
          </span>
        </motion.div>

        {/*
         * Monumental rather than uppercase. The reference sets its headlines
         * in bold caps, but Georgian has no uppercase — text-transform would
         * leave four locales shouting and one not. Weight, size and tight
         * tracking carry the same architectural register in all five.
         *
         * Leading opened from 1.02 to 1.08: at display size the tighter
         * setting was welding the lines into a block.
         */}
        <h1 className="mt-10 max-w-4xl font-sans text-[2.4rem] leading-[1.08] font-bold tracking-[-0.033em] text-balance text-white sm:mt-12 sm:text-[3.4rem] lg:text-[4.2rem]">
          <WordReveal text={t(dict.hero.title)} immediate delay={0.3} />
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 max-w-lg text-[1rem] leading-[1.8] text-white/75 sm:mt-9"
        >
          {t(dict.hero.subtitle)}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 lg:mt-16"
        >
          <SearchBar onDark />
        </motion.div>

        <a
          href="#projects"
          className="mt-10 hidden items-center gap-3 text-[0.72rem] tracking-[0.2em] text-white/60 uppercase transition-colors hover:text-white lg:inline-flex"
        >
          <ArrowDown className="size-3.5 animate-bounce" />
          {t(dict.hero.scrollCta)}
        </a>
      </motion.div>
    </section>
  );
}
