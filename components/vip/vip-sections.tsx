"use client";

import Image from "next/image";
import { ArrowDown, ArrowUpRight, FileDown, Lock } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { BUDGET_LABEL } from "@/components/site/lead-qualifiers";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { statusLabels } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { formatHandover } from "@/lib/i18n";
import type { VipPageContent } from "@/lib/pages";
import type { VipTeaser } from "@/lib/vip";
import { VipAccessForm } from "./vip-access-form";

/**
 * The public VIP page, `/[locale]/vip`.
 *
 * What it receives is the whole of what it can show: the page's words (panel
 * content, public by nature), the teasers (see `VipTeaser` - the only VIP
 * data that leaves the server) and whether a bank-details PDF has been
 * uploaded. It is never handed a `Project`, so nothing below can print a
 * name by accident.
 *
 * Four movements, in the order a buyer reasons: what membership is, what it
 * gives, what is behind the door, and how to get through it.
 */

/** The in-page anchor both the hero and every card point at. */
const ACCESS = "access";

export function VipPage({
  content,
  teasers,
  summary,
  bankDetailsHref,
}: {
  content: VipPageContent;
  teasers: VipTeaser[];
  /** How many and where - see `vipSummaryOf`. Nothing that names a project. */
  summary: { count: number; locations: string[] };
  /** Null until the office uploads the PDF; the button stays hidden till then. */
  bankDetailsHref: string | null;
}) {
  return (
    <>
      <VipHero content={content} summary={summary} bankDetailsHref={bankDetailsHref} />
      <VipBenefits content={content} />
      <VipCollection content={content} teasers={teasers} />
      <VipAccess content={content} bankDetailsHref={bankDetailsHref} />
    </>
  );
}

function VipHero({
  content,
  summary,
  bankDetailsHref,
}: {
  content: VipPageContent;
  summary: { count: number; locations: string[] };
  bankDetailsHref: string | null;
}) {
  const { t } = useLocale();
  return (
    // The tint runs up under the fixed header, so the padding that clears
    // the header is inside it: a strip of plain ground between the bar and
    // the hero read as a gap.
    <section className="border-b border-rule bg-surface-2">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 pt-28 pb-14 sm:px-6 sm:pt-36 sm:pb-20 lg:grid-cols-[1fr_20rem] lg:items-end lg:gap-16 lg:pb-24">
        <div className="max-w-3xl">
          <p className="eyebrow text-brand-600">{t(content.eyebrow)}</p>
          {/* Server-rendered like every heading here, and not revealed: it is
              the first thing on the page and what a crawler should read. */}
          <h1 className="mt-6 font-display text-[1.9rem] leading-[1.14] font-medium tracking-[-0.015em] text-balance text-petrol sm:text-[2.8rem] lg:text-[3.4rem]">
            {t(content.title)}
          </h1>
          <p className="mt-6 max-w-2xl text-[0.98rem] leading-[1.75] text-petrol/80 sm:text-[1.05rem]">
            {t(content.lead)}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a
              href={`#${ACCESS}`}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-7 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
            >
              {t(dict.vip.requestAccess)}
              <ArrowDown className="size-4" />
            </a>
            {bankDetailsHref && (
              <a
                href={bankDetailsHref}
                download
                className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-rule bg-surface px-7 py-4 text-[0.88rem] text-petrol/85 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
              >
                <FileDown className="size-4" />
                {t(dict.vip.bankDetails)}
              </a>
            )}
          </div>
        </div>

        {/*
         * The collection in two facts, where a laptop otherwise shows half a
         * hero of empty tint: how many, and where. Both come from
         * `vipSummaryOf`, which knows nothing else. Hidden while the
         * collection is empty rather than announcing a zero.
         */}
        {summary.count > 0 && (
          <div className="border-t border-rule pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
            <p className="eyebrow text-[0.625rem] text-petrol/70">{t(dict.vip.inCollection)}</p>
            <p className="mt-3 font-display text-[3.2rem] leading-none text-petrol tabular-nums lg:text-[4.2rem]">
              {summary.count}
            </p>
            {summary.locations.length > 0 && (
              <p className="mt-4 text-[0.9rem] leading-relaxed text-petrol/80">
                {summary.locations.join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function VipBenefits({ content }: { content: VipPageContent }) {
  const { t } = useLocale();
  return (
    <section className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-20">
      {/* Numbered and ruled like Why Us, not boxed: four claims read down one
          line, and a fifth needs no decision about the grid. */}
      <ol className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
        {content.benefits.map((benefit, index) => (
          <Reveal key={index} as="li" delay={index % 2} className="border-t border-rule pt-6">
            <span className="eyebrow text-[0.625rem] text-brand-600 tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h2 className="mt-3 font-display text-[1.35rem] leading-snug text-petrol sm:text-[1.5rem]">
              {t(benefit.title)}
            </h2>
            {t(benefit.body) && (
              <p className="mt-3 max-w-md text-[0.9rem] leading-relaxed text-petrol/80">
                {t(benefit.body)}
              </p>
            )}
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function VipCollection({
  content,
  teasers,
}: {
  content: VipPageContent;
  teasers: VipTeaser[];
}) {
  const { t } = useLocale();
  return (
    <section className="border-y border-rule bg-surface-2">
      <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-20">
        <SectionHeading
          eyebrow="VIP"
          title={t(content.collectionTitle)}
          description={t(content.collectionLead)}
        />
        {teasers.length > 0 ? (
          <div className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-3">
            {teasers.map((teaser, index) => (
              <Reveal key={teaser.key} delay={index % 3}>
                <TeaserCard teaser={teaser} />
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="mt-10 max-w-xl rounded-2xl border border-rule bg-surface px-6 py-5 text-[0.92rem] leading-relaxed text-petrol/80">
            {t(dict.vip.collectionEmpty)}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * One blurred project.
 *
 * The photograph is 48×36 pixels when it arrives (`/api/vip-cover`), so the
 * CSS blur on it is only there to turn the blocks into a soft wash; it hides
 * nothing that is not already gone. The location takes the place of the name
 * as the card's title - it is what the visitor may know - and the lock sits
 * where the eye goes first, on the picture.
 */
function TeaserCard({ teaser }: { teaser: VipTeaser }) {
  const { t } = useLocale();
  const handover = teaser.handover
    ? formatHandover(t(dict.card.handover), teaser.handover)
    : t(dict.card.delivered);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-rule bg-surface">
      <div className="relative aspect-4/3 overflow-hidden bg-petrol/10 lg:aspect-3/2">
        {teaser.key && (
          <Image
            src={`/api/vip-cover/${teaser.key}`}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="scale-125 object-cover blur-xl"
          />
        )}
        <div className="absolute inset-0 bg-scrim/20" />
        <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-scrim/70 px-3 py-1.5 text-[0.68rem] tracking-[0.08em] text-cream backdrop-blur-md">
          <span
            className={
              teaser.status === "construction"
                ? "size-1.5 rounded-full bg-brand-300"
                : "size-1.5 rounded-full bg-cream/70"
            }
          />
          {t(statusLabels[teaser.status])}
        </span>
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-scrim/65 px-4 py-2 text-[0.74rem] tracking-[0.04em] text-cream backdrop-blur-md">
            <Lock className="size-3.5 shrink-0" />
            {t(dict.vip.locked)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="eyebrow text-brand-600">VIP</p>
        <h3 className="mt-2.5 font-display text-[1.45rem] leading-[1.18] font-normal text-petrol lg:text-[1.55rem]">
          {teaser.location}
        </h3>
        {teaser.district && (
          <p className="mt-1.5 text-[0.8rem] text-petrol/70">{teaser.district}</p>
        )}

        <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-rule pt-4">
          <div className="min-w-0">
            <dt className="text-[0.72rem] leading-snug text-petrol/70">{t(dict.vip.priceRange)}</dt>
            <dd className="mt-1 text-[0.95rem] leading-snug text-petrol tabular-nums">
              {t(teaser.priceBand ? BUDGET_LABEL[teaser.priceBand] : dict.card.priceOnRequest)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[0.72rem] leading-snug text-petrol/70">{t(dict.detail.handoverLabel)}</dt>
            <dd className="mt-1 text-[0.95rem] leading-snug text-petrol">{handover}</dd>
          </div>
        </dl>

        <div className="mt-auto pt-5">
          <a
            href={`#${ACCESS}`}
            className="flex items-center justify-between gap-3 rounded-xl border border-rule px-4 py-3 text-[0.82rem] text-petrol/85 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
          >
            {t(dict.vip.requestAccess)}
            <ArrowUpRight className="size-4 shrink-0 text-petrol/70" />
          </a>
        </div>
      </div>
    </article>
  );
}

function VipAccess({
  content,
  bankDetailsHref,
}: {
  content: VipPageContent;
  bankDetailsHref: string | null;
}) {
  const { t } = useLocale();
  return (
    <section
      id={ACCESS}
      // Room above the fixed header when the hero's button scrolls here.
      className="scroll-mt-24 mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-20"
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div>
          <SectionHeading
            eyebrow={t(dict.vip.requestAccess)}
            title={t(content.accessTitle)}
            description={t(content.accessLead)}
          />
          <ol className="mt-10 flex flex-col gap-6">
            {content.steps.map((step, index) => (
              <li key={index} className="grid grid-cols-[auto_1fr] gap-x-5">
                <span className="flex size-10 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-[0.82rem] font-medium text-brand-700 tabular-nums">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-display text-[1.2rem] leading-snug text-petrol">
                    {t(step.title)}
                  </h3>
                  {t(step.body) && (
                    <p className="mt-1.5 text-[0.88rem] leading-relaxed text-petrol/80">
                      {t(step.body)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {bankDetailsHref && (
            <a
              href={bankDetailsHref}
              download
              className="mt-8 inline-flex items-center gap-2.5 rounded-xl border border-rule bg-surface px-5 py-3.5 text-[0.85rem] text-petrol/85 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
            >
              <FileDown className="size-4 text-brand-700" />
              {t(dict.vip.bankDetails)}
            </a>
          )}
        </div>
        <VipAccessForm />
      </div>
    </section>
  );
}
