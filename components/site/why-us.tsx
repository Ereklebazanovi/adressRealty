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
      className="relative border-y border-rule bg-surface-2"
    >
      <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-6 lg:py-32">
        <SectionHeading
          eyebrow={t(dict.why.eyebrow)}
          title={t(dict.why.title)}
          description={t(dict.why.description)}
        />

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2">
          {advantages.map((item, index) => {
            const Icon = icons[item.icon];
            return (
              <Reveal
                key={item.icon}
                delay={index}
                className="bg-surface p-7 transition-colors duration-500 hover:bg-surface-2 lg:p-9"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-brand-600">
                  <Icon className="size-[1.15rem]" />
                </span>
                <h3 className="mt-6 font-display text-xl leading-snug text-petrol">
                  {t(item.title)}
                </h3>
                <p className="mt-3.5 text-[0.88rem] leading-relaxed text-petrol/70">
                  {t(item.body)}
                </p>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.value} className="bg-surface px-6 py-9 text-center">
              <p className="font-display text-3xl text-brand-600 sm:text-4xl">
                {metric.value}
              </p>
              <p className="mt-3 text-[0.75rem] leading-relaxed tracking-[0.03em] text-petrol/70">
                {t(metric.label)}
              </p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
