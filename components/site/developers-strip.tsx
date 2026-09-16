"use client";

import { Reveal } from "@/components/ui/reveal";
import { developers } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";

export function DevelopersStrip() {
  const { t } = useLocale();

  return (
    <section
      id="developers"
      className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24"
    >
      <Reveal className="text-center">
        <span className="eyebrow text-petrol/70">{t(dict.developers.eyebrow)}</span>
        <p className="mx-auto mt-5 max-w-lg text-[0.88rem] leading-relaxed text-petrol/70">
          {t(dict.developers.description)}
        </p>
      </Reveal>

      <Reveal
        delay={1}
        className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-6"
      >
        {developers.map((name) => (
          <div
            key={name}
            className="flex min-h-24 items-center justify-center bg-surface px-3 text-center text-[0.74rem] font-medium tracking-[0.2em] text-petrol/70 transition-colors duration-500 hover:bg-surface-2 hover:text-petrol"
          >
            {name}
          </div>
        ))}
      </Reveal>
    </section>
  );
}
