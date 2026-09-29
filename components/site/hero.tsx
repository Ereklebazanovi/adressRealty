"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import {
  motion,
  useScroll,
  useTransform,
} from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ArrowDown } from "lucide-react";
import { WordReveal } from "@/components/ui/word-reveal";
import { HeroEngine, type VipGlance } from "./hero-engine";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { HomeSection } from "@/lib/pages";
import { cn } from "@/lib/utils";

/**
 * Shown while the video buffers, and in place of it under reduced motion.
 * Pulled from frame 45 of the footage itself rather than from stock, so the
 * swap to video is invisible and the first paint costs no third-party request.
 */
const POSTER = "/hero-poster.jpg";

/**
 * Headline measure, size, leading and tracking — per script, not per site.
 *
 * 67px of Georgian is not 67px of Latin. Mkhedruli has no capitals and no
 * lowercase: every letter sits in one band with a tall x-height, and its
 * average advance measured about 0.76em against roughly 0.5em for the Latin
 * alphabet. At one shared size the Azerbaijani headline set three lines and
 * the Georgian set four, half again as much ink, and the plate stopped being
 * cinematic and became a wall.
 *
 * So each script is given the size that produces the same *weight on the
 * page*, rather than the same number. Georgian also takes a wider measure and
 * more leading — it carries ascenders and descenders that Latin caps do not —
 * and no negative tracking, which closes its counters before it tightens the
 * line. Cyrillic sits between the two.
 *
 * Written out as whole class strings on purpose: Tailwind v4 finds classes by
 * scanning source text, so a composed `text-[${size}]` would produce nothing
 * in the stylesheet.
 */
const HEADLINE: Record<Locale, string> = {
  az: "max-w-4xl text-[2.05rem] leading-[1.12] tracking-[-0.014em] sm:text-[2.9rem] lg:text-[3.6rem]",
  tr: "max-w-4xl text-[2.05rem] leading-[1.12] tracking-[-0.014em] sm:text-[2.9rem] lg:text-[3.6rem]",
  en: "max-w-4xl text-[2.05rem] leading-[1.12] tracking-[-0.014em] sm:text-[2.9rem] lg:text-[3.6rem]",
  ka: "max-w-5xl text-[1.7rem] leading-[1.24] tracking-normal sm:text-[2.4rem] lg:text-[2.95rem]",
  ru: "max-w-4xl text-[1.95rem] leading-[1.16] tracking-[-0.008em] sm:text-[2.75rem] lg:text-[3.4rem]",
};

/** `copy`: the hero's words and photo, the office's (the home page in the panel). */
export function Hero({ vip, copy }: { vip: VipGlance; copy: HomeSection<"hero"> }) {
  const { t, locale } = useLocale();
  const ref = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();

  // The markup always asks to autoplay: the server cannot know the
  // preference, and the first client render has to match what it sent (see
  // `lib/use-reduced-motion.ts`). Flipping `autoPlay` afterwards does not
  // stop a video already running, so under reduced motion it is paused here,
  // on the render after hydration.
  useEffect(() => {
    if (reduce) video.current?.pause();
  }, [reduce]);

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
        {/* The office's photo, when it has uploaded one, replaces the
            footage outright - no video loading behind a still nobody sees.
            Priority, because it is the first screen's largest paint. */}
        {copy.heroImage ? (
          <Image
            src={copy.heroImage}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        ) : (
          <video
            ref={video}
            // Muted + playsInline are what make mobile browsers allow autoplay
            // at all. Under reduced motion the effect above stops it, and the
            // still frame stands in for the footage.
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
        )}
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
      {/*
       * `pt-32` on phones, `pt-40` above. On a desktop the content is
       * shorter than the plate and this padding never shows; on a phone the
       * Georgian headline and subtitle overflow it, so every pixel here is a
       * pixel of the search card pushed below the first screen. 32px of
       * sky is a cheaper loss than the card's top row.
       */}
      <motion.div
        style={reduce ? undefined : { opacity: fade }}
        className="mx-auto w-full max-w-7xl px-5 pt-32 pb-20 sm:px-6 sm:pt-40 sm:pb-24 lg:pb-28"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.15 }}
          className="flex items-center gap-4"
        >
          <span className="h-px w-12 shrink-0 bg-brand-300" />
          <span className="eyebrow text-brand-100">
            {t(copy.heroEyebrow)}
            <span className="hidden sm:inline">
              {" "}· {t(dict.hero.eyebrowPlaces)}
            </span>
          </span>
        </motion.div>

        {/*
         * Set in the display face, like every other headline on the site.
         *
         * This was `font-sans font-bold` at 4.2rem — an adaptation of a
         * reference that sets its headlines in bold caps, reached for because
         * Georgian has no uppercase and `text-transform` would have left four
         * locales shouting and one not. What it produced in Georgian was a
         * four-line wall: 67px of bold Noto Sans, and the headline swallowed
         * half the plate.
         *
         * The register the site actually speaks in is the one every other
         * heading already uses — Bodoni on the project page, on the section
         * labels, in the contact plate. The hero was the single exception.
         * Weight 500 rather than 400 is the concession to the footage: a
         * Didone's hairlines are thin, and this is white type over moving
         * video rather than over paper.
         */}
        <h1
          className={cn(
            "mt-10 font-display font-medium text-balance text-white sm:mt-12",
            HEADLINE[locale],
          )}
        >
          <WordReveal text={t(copy.heroTitle)} immediate delay={0.3} />
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 max-w-lg text-[1rem] leading-[1.8] text-white/75 sm:mt-9"
        >
          {t(copy.heroSubtitle)}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 lg:mt-16"
        >
          <HeroEngine vip={vip} />
        </motion.div>

        <a
          href="#showcase"
          className="mt-10 hidden items-center gap-3 text-[0.72rem] tracking-[0.2em] text-white/60 uppercase transition-colors hover:text-white lg:inline-flex"
        >
          <ArrowDown className="size-3.5 animate-bounce" />
          {t(dict.hero.scrollCta)}
        </a>
      </motion.div>
    </section>
  );
}
