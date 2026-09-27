"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { dict } from "@/lib/dictionary";
import {
  WHY_GEORGIA_PLACES,
  type LocalizedBlock,
  type WhyGeorgiaContent,
  type WhyGeorgiaPlace,
} from "@/lib/pages";
import { cn } from "@/lib/utils";
import { photoOf, type PlaceLink } from "@/lib/why-georgia";
import { useLocale } from "./locale-context";

/**
 * The body of /why-georgia, below its server-rendered h1: an optional band of
 * figures, then one chapter per place - Georgia, Tbilisi, Batumi - each a
 * photograph beside its text, alternating sides on a laptop so the page reads
 * as a sequence of places rather than as a list.
 *
 * Every word is the panel's (`pages/why-georgia`), falling back to the repo's
 * (`DEFAULT_WHY_GEORGIA_PAGE`); only the place names and the link labels are
 * interface.
 */
export function WhyGeorgiaBody({
  content,
  links,
}: {
  content: WhyGeorgiaContent;
  links: Record<WhyGeorgiaPlace, PlaceLink | null>;
}) {
  return (
    <>
      <Facts facts={content.facts} />
      {WHY_GEORGIA_PLACES.map((place, index) => (
        <Chapter key={place} place={place} index={index} content={content} link={links[place]} />
      ))}
    </>
  );
}

/**
 * Hidden while empty, which is the default: the client supplies each figure
 * with its source, and until then the page makes its case without numbers.
 */
function Facts({ facts }: { facts: LocalizedBlock[] }) {
  const { t } = useLocale();
  if (facts.length === 0) return null;

  return (
    // Only a rule below: the page draws the one above, under the header.
    <section className="border-b border-rule bg-surface-2">
      <div className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-6 sm:py-12">
        <p className="eyebrow text-petrol/70">{t(dict.whyGeorgia.facts)}</p>
        <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
          {facts.map((fact, index) => (
            // The figure above its label, by `order`: a list needs dt before
            // dd, and column-reverse aligned figures by their labels' length.
            <Reveal key={index} delay={index} className="flex flex-col gap-2">
              <dt className="order-2 text-[0.84rem] leading-snug text-petrol/70">{t(fact.body)}</dt>
              <dd className="order-1 font-display text-[2rem] leading-none text-petrol tabular-nums sm:text-[2.4rem]">
                {t(fact.title)}
              </dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Chapter({
  place,
  index,
  content,
  link,
}: {
  place: WhyGeorgiaPlace;
  index: number;
  content: WhyGeorgiaContent;
  link: PlaceLink | null;
}) {
  const { t, locale } = useLocale();
  const name = t(dict.whyGeorgia.places[place]);
  const points = content[`${place}Points`];
  // Photo right on every other chapter, from `lg`; on a phone it is always
  // above its text, where a reader expects the picture of what they are
  // about to read about.
  const flipped = index % 2 === 1;

  return (
    <section
      id={place}
      className={cn(
        "mx-auto w-full max-w-7xl scroll-mt-24 px-5 py-14 sm:px-6 sm:py-16 lg:py-24",
        index > 0 && "border-t border-rule",
      )}
    >
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-14">
        <Reveal
          className={cn(
            "relative aspect-[4/3] overflow-hidden bg-surface-2 lg:sticky lg:top-28 lg:col-span-7 lg:aspect-[5/4]",
            flipped && "lg:order-2",
          )}
        >
          <Image
            src={photoOf(content, place)}
            alt={name}
            fill
            sizes="(min-width: 1280px) 720px, (min-width: 1024px) 58vw, 100vw"
            className="object-cover"
          />
        </Reveal>

        <div className="lg:col-span-5 lg:pt-2">
          <Reveal>
            <p className="eyebrow text-brand-600">
              <span className="tabular-nums">{String(index + 1).padStart(2, "0")}</span>
              {" · "}
              {name}
            </p>
            <h2 className="mt-4 font-display text-[1.7rem] leading-[1.18] font-medium tracking-[-0.01em] text-balance text-petrol sm:text-[2.1rem]">
              {t(content[`${place}Title`])}
            </h2>
            <p className="mt-5 text-[0.95rem] leading-[1.75] text-petrol/80">
              {t(content[`${place}Body`])}
            </p>
          </Reveal>

          <ul className="mt-8 border-b border-rule">
            {points.map((point, at) => (
              <Reveal key={at} as="li" delay={at} className="border-t border-rule py-4">
                <h3 className="text-[0.95rem] font-medium text-petrol">{t(point.title)}</h3>
                {t(point.body) && (
                  <p className="mt-1.5 text-[0.86rem] leading-relaxed text-petrol/70">{t(point.body)}</p>
                )}
              </Reveal>
            ))}
          </ul>

          {link && (
            <Link
              href={`/${locale}${link.href}`}
              className="group mt-7 inline-flex items-center gap-2 text-[0.86rem] font-medium text-brand-700 transition-colors hover:text-brand-600"
            >
              {t(dict.whyGeorgia.projectsIn[place])}
              <span className="text-petrol/70 tabular-nums">{link.count}</span>
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
