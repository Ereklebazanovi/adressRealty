"use client";

import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { SearchBar } from "./search-bar";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

export function Hero() {
  const { t } = useLocale();

  const heroStats = [
    { value: "0%", label: t(dict.hero.statCommission) },
    { value: "150+", label: t(dict.hero.statUnits) },
    { value: "12+", label: t(dict.hero.statDevelopers) },
  ];

  return (
    <section className="grain relative isolate pt-16 sm:pt-20">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6">
        {/*
         * Asymmetric: a metadata rail, the argument, then the photograph as a
         * panel. The dark build put type over a full-bleed image; on ivory that
         * would leave one dark island on an otherwise light page, so the image
         * gets a column of its own and the headline gets the paper.
         */}
        <div className="grid items-stretch lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,23rem)]">
          <div className="hidden flex-col justify-end gap-5 border-r border-rule py-16 pr-8 lg:flex">
            <span className="h-px w-10 bg-brand-600" />
            <p className="eyebrow text-brand-700">{t(dict.hero.eyebrow)}</p>
            <p className="eyebrow text-petrol/70">{t(dict.hero.eyebrowPlaces)}</p>
          </div>

          <div className="py-12 sm:py-14 lg:py-16 lg:pr-12 lg:pl-10">
            {/* Below lg the rail collapses back into a single inline label. */}
            <div className="flex items-center gap-3.5 lg:hidden">
              <span className="h-px w-10 shrink-0 bg-brand-600" />
              <span className="eyebrow text-brand-700">
                {t(dict.hero.eyebrow)}
                <span className="hidden sm:inline">
                  {" "}· {t(dict.hero.eyebrowPlaces)}
                </span>
              </span>
            </div>

            <h1 className="mt-7 font-display text-[2.05rem] leading-[1.14] font-normal tracking-[-0.012em] text-balance text-petrol sm:text-[2.9rem] sm:leading-[1.08] lg:mt-0 lg:text-[3.5rem]">
              {t(dict.hero.title)}
            </h1>

            <p className="mt-7 max-w-xl text-[0.95rem] leading-[1.75] text-petrol/75">
              {t(dict.hero.subtitle)}
            </p>

            <dl className="mt-10 grid grid-cols-3 gap-x-4 border-t border-rule pt-7 sm:mt-12 sm:gap-x-8">
              {heroStats.map((stat, i) => (
                <div
                  key={stat.label}
                  className={cn(i > 0 && "border-l border-rule pl-4 sm:pl-8")}
                >
                  <dt className="sr-only">{stat.label}</dt>
                  <dd>
                    <span className="block font-display text-[1.7rem] leading-none text-petrol sm:text-[2rem]">
                      {stat.value}
                    </span>
                    <span className="mt-2.5 block text-[0.7rem] leading-[1.45] text-petrol/70 sm:text-[0.74rem]">
                      {stat.label}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Full-bleed on phones, a bordered panel from lg. */}
          <div className="relative -mx-5 aspect-4/3 overflow-hidden sm:-mx-6 sm:aspect-16/9 lg:mx-0 lg:aspect-auto lg:border-l lg:border-rule">
            <Image
              src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00"
              alt=""
              fill
              preload
              quality={88}
              sizes="(min-width: 1024px) 23rem, 100vw"
              className="object-cover object-center"
            />
          </div>
        </div>

        <div className="border-t border-rule py-10 lg:py-12">
          <SearchBar />

          <a
            href="#projects"
            className="mt-9 hidden items-center gap-3 text-[0.72rem] tracking-[0.2em] text-petrol/70 uppercase transition-colors hover:text-brand-700 lg:inline-flex"
          >
            <ArrowDown className="size-3.5 animate-bounce" />
            {t(dict.hero.scrollCta)}
          </a>
        </div>
      </div>
    </section>
  );
}
