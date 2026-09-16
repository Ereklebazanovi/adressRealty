"use client";

import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { SearchBar } from "./search-bar";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";

export function Hero() {
  const { t } = useLocale();

  const heroStats = [
    { value: "0%", label: t(dict.hero.statCommission) },
    { value: "150+", label: t(dict.hero.statUnits) },
    { value: "12+", label: t(dict.hero.statDevelopers) },
  ];

  return (
    <section className="grain relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden pt-32">
      <Image
        src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00"
        alt=""
        fill
        preload
        quality={90}
        sizes="100vw"
        className="-z-20 object-cover object-center"
      />

      {/* Two stacked washes: a vertical fade that seats the copy, and a corner
          vignette that keeps the edges from feeling flat. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink-950/92 via-ink-950/65 to-ink-950" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_0%,transparent_20%,rgba(16,20,26,0.85)_100%)]" />

      <div className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-6 sm:pb-20 lg:pb-24">
        <div className="max-w-3xl">
          <div className="flex items-center gap-3.5">
            <span className="h-px w-10 shrink-0 bg-brand-500" />
            {/* The city pair is dropped on phones so the label never wraps
                under the rule. */}
            <span className="eyebrow text-brand-200/90">
              {t(dict.hero.eyebrow)}
              <span className="hidden sm:inline">
                {" "}· {t(dict.hero.eyebrowPlaces)}
              </span>
            </span>
          </div>

          <h1 className="mt-7 font-display text-[2rem] leading-[1.18] font-medium tracking-[-0.01em] text-white text-balance sm:text-5xl sm:leading-[1.1] lg:text-[3.85rem]">
            {t(dict.hero.title)}
          </h1>

          <p className="mt-6 max-w-xl text-[0.92rem] leading-[1.75] text-white/60 sm:text-base sm:leading-relaxed">
            {t(dict.hero.subtitle)}
          </p>

          {/* A hairline and real padding keep the three figures from
              crowding the paragraph on a phone. */}
          <dl className="mt-9 grid grid-cols-3 gap-x-5 border-t border-white/10 pt-7 sm:mt-11 sm:flex sm:flex-wrap sm:gap-x-14 sm:gap-y-6 sm:border-t-0 sm:pt-0">
            {heroStats.map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd>
                  <span className="block font-display text-[1.55rem] leading-none text-white sm:text-3xl">
                    {stat.value}
                  </span>
                  <span className="mt-2.5 block text-[0.7rem] leading-[1.45] tracking-[0.02em] text-white/65 sm:mt-2 sm:text-[0.72rem] sm:tracking-[0.05em]">
                    {stat.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-11 lg:mt-14">
          <SearchBar />
        </div>

        <a
          href="#projects"
          className="mt-10 hidden items-center gap-3 text-[0.72rem] tracking-[0.2em] text-white/35 uppercase transition-colors hover:text-white/70 lg:inline-flex"
        >
          <ArrowDown className="size-3.5 animate-bounce" />
          {t(dict.hero.scrollCta)}
        </a>
      </div>
    </section>
  );
}
