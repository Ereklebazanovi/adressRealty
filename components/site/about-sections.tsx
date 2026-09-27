"use client";

import Image from "next/image";
import { Reveal } from "@/components/ui/reveal";
import type { AboutPageContent } from "@/lib/pages";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * The body of /about below its server-rendered h1: who we are, the
 * principles, how we work. Every word is the panel's (`pages/about`), falling
 * back to `DEFAULT_ABOUT_PAGE`.
 *
 * The principles are drawn as Why Us is on the home page - a numbered table
 * of contents on the tinted band - because they answer the same question in
 * the agency's own words; Why Us itself left this page when they arrived, so
 * a reader coming from the home page is not shown the same five rows again.
 */
export function AboutBody({ content }: { content: AboutPageContent }) {
  const { t } = useLocale();

  return (
    <>
      <section className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-24">
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-14">
          {/* With a photo, the text is one column beside it. Without one - the
              default, since no stock picture stands in for the agency's own
              people - the heading and the text share the width instead, so
              a single paragraph does not sit in a third of the page. */}
          <Reveal
            className={cn(content.image ? "lg:col-span-5" : "grid gap-5 lg:col-span-12 lg:grid-cols-12 lg:gap-14")}
          >
            <h2
              className={cn(
                "font-display text-[1.7rem] leading-[1.18] font-medium tracking-[-0.01em] text-balance text-petrol sm:text-[2.1rem]",
                !content.image && "lg:col-span-4",
              )}
            >
              {t(content.whoTitle)}
            </h2>
            <p
              className={cn(
                "text-[0.95rem] leading-[1.75] text-petrol/80",
                content.image ? "mt-5" : "max-w-2xl lg:col-span-8 lg:text-[1.02rem]",
              )}
            >
              {t(content.whoBody)}
            </p>
          </Reveal>
          {content.image && (
            <Reveal className="relative aspect-[4/3] overflow-hidden bg-surface-2 lg:col-span-7">
              <Image
                src={content.image}
                alt={t(content.whoTitle)}
                fill
                sizes="(min-width: 1280px) 720px, (min-width: 1024px) 58vw, 100vw"
                className="object-cover"
              />
            </Reveal>
          )}
        </div>
      </section>

      <section className="border-y border-rule bg-surface-2">
        <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-24">
          <Reveal>
            <h2 className="font-display text-[1.7rem] leading-[1.18] font-medium tracking-[-0.01em] text-balance text-petrol sm:text-[2.1rem]">
              {t(content.principlesTitle)}
            </h2>
          </Reveal>
          <ol className="mt-10 border-b border-rule lg:mt-12">
            {content.principles.map((item, index) => (
              <Reveal
                key={index}
                as="li"
                delay={index}
                className="grid grid-cols-[auto_1fr] gap-x-5 border-t border-rule py-6 sm:gap-x-7 sm:py-7"
              >
                <span className="font-display text-[1.6rem] leading-none text-brand-600/55 tabular-nums sm:text-[2rem]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[1.3rem] leading-snug text-petrol sm:text-[1.5rem]">
                    {t(item.title)}
                  </h3>
                  {t(item.body) && (
                    <p className="mt-3 max-w-2xl text-[0.88rem] leading-relaxed text-petrol/70">
                      {t(item.body)}
                    </p>
                  )}
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-24">
        <Reveal>
          <h2 className="font-display text-[1.7rem] leading-[1.18] font-medium tracking-[-0.01em] text-balance text-petrol sm:text-[2.1rem]">
            {t(content.stepsTitle)}
          </h2>
        </Reveal>
        {/* Four across on a laptop, read left to right as the sequence it
            is; two by two on a tablet, one column on a phone. */}
        <ol className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
          {content.steps.map((step, index) => (
            <Reveal key={index} as="li" delay={index} className="border-t border-rule pt-5">
              <span className="eyebrow text-brand-600 tabular-nums">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 text-[1.02rem] font-medium text-petrol">{t(step.title)}</h3>
              {t(step.body) && (
                <p className="mt-2 text-[0.86rem] leading-relaxed text-petrol/70">{t(step.body)}</p>
              )}
            </Reveal>
          ))}
        </ol>
      </section>
    </>
  );
}
