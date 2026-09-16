"use client";

import { LineChart, Percent, Scale, Tag } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { advantages, metrics } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";

const icons = {
  percent: Percent,
  tag: Tag,
  scale: Scale,
  chart: LineChart,
} as const;

export function WhyUs() {
  const { t } = useLocale();

  return (
    <section
      id="investment"
      className="relative border-y border-white/8 bg-ink-900/40"
    >
      <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-6 lg:py-32">
        <SectionHeading
          eyebrow={t(dict.why.eyebrow)}
          title={t(dict.why.title)}
          description={t(dict.why.description)}
        />

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/8 sm:grid-cols-2">
          {advantages.map((item, index) => {
            const Icon = icons[item.icon];
            return (
              <Reveal
                key={item.icon}
                delay={index}
                className="bg-ink-850 p-7 transition-colors duration-500 hover:bg-ink-800 lg:p-9"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
                  <Icon className="size-[1.15rem]" />
                </span>
                <h3 className="mt-6 font-display text-xl leading-snug text-white">
                  {t(item.title)}
                </h3>
                <p className="mt-3.5 text-[0.88rem] leading-relaxed text-white/50">
                  {t(item.body)}
                </p>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/8 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.value} className="bg-ink-950 px-6 py-9 text-center">
              <p className="font-display text-3xl text-brand-300 sm:text-4xl">
                {metric.value}
              </p>
              <p className="mt-3 text-[0.75rem] leading-relaxed tracking-[0.03em] text-white/45">
                {t(metric.label)}
              </p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
