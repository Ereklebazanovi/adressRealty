"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, ChevronDown, Expand, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { Lightbox, type LightboxImage } from "@/components/project/lightbox";
import { useLocale } from "@/components/site/locale-context";
import { useSettings } from "@/components/site/settings-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { planBadgeLabels } from "@/lib/data";
import { dict, fill } from "@/lib/dictionary";
import { READER_CURRENCY } from "@/lib/fx";
import { formatHandover, localeUrl, type Locale } from "@/lib/i18n";
import { leadProjectOf, leadUnitOf, type LeadProject, type LeadUnit } from "@/lib/leads";
import { pricePerSqmOf, type ResolvedItem } from "@/lib/selections";
import { site } from "@/lib/site";
import { cn, formatAmount } from "@/lib/utils";

/**
 * The personal selection page, below the header.
 *
 * Read on a phone, nearly always: the link arrives in WhatsApp. So on a phone
 * nothing is hidden to the side. The first version was a swipeable row of
 * cards with a comparison table under it, and both failed the same way on a
 * real screen: a sideways row does not announce that it scrolls, and a
 * four-column table at 390px shows two columns and a frozen label smeared
 * over the rest.
 *
 * What replaced them is one direction of travel. "At a glance" comes first -
 * a row per apartment with the three figures a buyer compares, in aligned
 * columns, so the comparison is made before any scrolling - and each row is
 * also the way to that apartment's card below. The cards stack, numbered
 * "2 / 3", so the reader always knows where they are.
 *
 * On a desktop the cards stand side by side on a CSS subgrid: every card's
 * rows share tracks, so a long project name or a three-line note in one card
 * does not push its price out of line with its neighbours'. Side by side and
 * aligned, the cards are the comparison, and the glance list is not shown.
 *
 * Every figure is live - `ResolvedItem` carries the project as the site
 * publishes it now - and a sold or withdrawn apartment keeps its card with a
 * stamp instead of a price, because the client was told about it and a card
 * silently missing is a question nobody answers.
 */

export type SelectionViewProps = {
  id: string;
  recipientName: string;
  intro: string;
  /** Already formatted in the page's language, on the server's clock. */
  prepared: string | null;
  /** The last edit, formatted the same way. `null` when never edited. */
  updated: string | null;
  items: ResolvedItem[];
};

/**
 * Columns per count, as static class names so Tailwind can see them.
 *
 * One column on a phone, two on a tablet, and every apartment in one row on a
 * desktop - the only width where the subgrid alignment applies, because a
 * wrapped second row would need gaps the shared row template does not have.
 */
const COLUMNS: Record<number, string> = {
  1: "mx-auto max-w-md",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/** The anchor a glance row jumps to. An element id, never a URL fragment. */
const cardId = (index: number) => `apartment-${index + 1}`;

function jumpTo(index: number) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById(cardId(index))
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** The link to this page, which every message carries so the office knows. */
function selectionLink(locale: Locale, id: string) {
  return localeUrl(site.url, locale, `s/${id}`);
}

/** Lead context for an item, from live data or, when gone, from the snapshot. */
function leadOf(entry: ResolvedItem, locale: Locale): {
  project: LeadProject;
  unit: LeadUnit;
} {
  if (entry.state === "gone") {
    const { snapshot } = entry.item;
    return {
      project: {
        slug: entry.item.projectSlug,
        name: snapshot.projectName,
        location: "",
      },
      unit: {
        name: snapshot.planName,
        areaSqm: snapshot.areaSqm,
        priceFromUsd: snapshot.priceFromUsd,
      },
    };
  }
  return {
    project: leadProjectOf(entry.project, locale),
    unit: leadUnitOf(entry.plan, locale),
  };
}

export function SelectionView({
  id,
  recipientName,
  intro,
  prepared,
  updated,
  items,
}: SelectionViewProps) {
  const { t } = useLocale();
  const one = items.length === 1;

  const heading = recipientName
    ? fill(
        t(one ? dict.selection.headingOneNamed : dict.selection.headingManyNamed),
        { name: recipientName },
      )
    : t(one ? dict.selection.headingOne : dict.selection.headingMany);

  /*
   * "3 ბინა · ბათუმი · თბილისი" - the scope of the page in one line, before
   * any of it is read. Places from live projects only; a withdrawn one has
   * no place to name.
   */
  const places = [
    ...new Set(
      items.flatMap((entry) =>
        entry.state === "gone" ? [] : [t(entry.project.location)],
      ),
    ),
  ];
  const summary = [
    fill(t(one ? dict.selection.countOne : dict.selection.countMany), {
      n: items.length,
    }),
    ...places,
  ].join(" · ");

  /*
   * One viewer for every drawing on the page, numbered over the drawings that
   * exist - the same rule the project page's floor plans follow, so arrow
   * keys never land on an apartment with nothing to show.
   */
  const [zoomed, setZoomed] = useState<number | null>(null);
  const drawings: (LightboxImage & { index: number })[] = items.flatMap(
    (entry, index) =>
      entry.state !== "gone" && entry.plan.planImage
        ? [
            {
              index,
              src: entry.plan.planImage,
              alt: `${entry.project.name} - ${t(entry.plan.name)}`,
            },
          ]
        : [],
  );

  return (
    <>
      {/* --------------------------- Greeting --------------------------- */}
      <section className="grain relative isolate pt-24 sm:pt-28">
        <div className="mx-auto w-full max-w-7xl px-5 pt-6 pb-12 sm:px-6 lg:pt-12 lg:pb-16">
          <span className="eyebrow text-brand-600">
            {t(dict.selection.eyebrow)} · {site.name}
          </span>
          <h1 className="mt-6 max-w-4xl font-display text-[2.1rem] leading-[1.12] font-medium tracking-[-0.015em] text-balance text-petrol sm:text-[2.8rem] lg:text-[3.4rem]">
            {heading}
          </h1>
          <p className="mt-4 text-[0.88rem] text-petrol/70">{summary}</p>
          {/* The broker's own words, as they wrote them - line breaks kept,
              because a note typed into a panel is a small letter, not a
              paragraph of copy. The rule beside it is what says "a person
              wrote this", as it does on each card's note. */}
          {intro && (
            <p className="mt-7 max-w-2xl border-l-2 border-brand-600/45 pl-4 text-[1rem] leading-[1.75] whitespace-pre-line text-petrol/85">
              {intro}
            </p>
          )}
          {prepared && (
            <p className="mt-6 text-[0.78rem] text-petrol/70">
              {fill(t(dict.selection.prepared), { date: prepared })}
              {updated &&
                updated !== prepared &&
                ` · ${fill(t(dict.selection.updated), { date: updated })}`}
            </p>
          )}
        </div>
      </section>

      {/* -------------------------- Apartments -------------------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-6 lg:pb-24">
        {!one && <Glance items={items} />}
        <Cards
          id={id}
          items={items}
          onZoom={(index) =>
            setZoomed(drawings.findIndex((drawing) => drawing.index === index))
          }
          hasDrawing={(index) => drawings.some((d) => d.index === index)}
        />
        <p className="mt-8 max-w-3xl text-[0.78rem] leading-relaxed text-petrol/70">
          {t(dict.selection.disclaimer)}
        </p>
      </section>

      <ContactPanel id={id} />

      <Lightbox
        images={drawings}
        index={zoomed}
        onIndex={setZoomed}
        label={t(dict.detail.plansHeading)}
      />
    </>
  );
}

/* --------------------------------- cards --------------------------------- */

/* -------------------------------- glance --------------------------------- */

/**
 * Every apartment in one screenful, before the cards.
 *
 * A row each, with the three figures a buyer actually compares - price,
 * area, and this apartment's price per square metre - in columns that line up
 * from row to row, so reading down a column is the comparison. The units are
 * the labels ("$", "m²", "/ m²"), which is what lets it fit a phone without a
 * header row.
 *
 * Each row is a button to its card, not a link: the page keeps one address,
 * and a campaign or a forwarded link never lands on a fragment.
 *
 * Hidden on a desktop, where the cards themselves stand side by side; shown
 * on paper, where it makes a printed selection start with its summary.
 */
function Glance({ items }: { items: ResolvedItem[] }) {
  const { t } = useLocale();

  return (
    <div className="mb-10 lg:hidden print:mb-8 print:block">
      <h2 className="eyebrow text-brand-600">{t(dict.selection.glanceHeading)}</h2>
      {/* Capped on a tablet: at full width the three figure columns drift
          so far apart that reading across a row stops being one glance. */}
      <ol className="mt-4 max-w-xl overflow-hidden rounded-2xl border border-rule bg-surface">
        {items.map((entry, index) => {
          const live = entry.state !== "gone" ? entry : null;
          const projectName = live ? live.project.name : entry.item.snapshot.projectName;
          const planName = live ? t(live.plan.name) : entry.item.snapshot.planName;
          const areaSqm = live ? live.plan.areaSqm : entry.item.snapshot.areaSqm;

          return (
            <li
              key={`${entry.item.projectSlug}/${entry.item.planId}`}
              className="border-b border-rule last:border-0"
            >
              <button
                type="button"
                onClick={() => jumpTo(index)}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-petrol/3"
              >
                <span className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-rule bg-surface-2">
                  {live ? (
                    <Image
                      src={live.project.image}
                      unoptimized={live.project.visibility === "vip"}
                      alt=""
                      fill
                      sizes="56px"
                      className={cn("object-cover", entry.state !== "available" && "opacity-50")}
                    />
                  ) : (
                    <Building2 className="absolute inset-0 m-auto size-5 text-petrol/30" />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="shrink-0 text-[0.72rem] font-semibold text-brand-700 tabular-nums">
                      {index + 1}
                    </span>
                    <span className="truncate font-display text-[1.02rem] leading-tight text-petrol">
                      {projectName}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[0.78rem] text-petrol/80">
                    {planName}
                  </span>

                  {/* Three equal columns in every row, so the figures line
                      up down the list. An apartment no longer for sale has
                      nothing to compare, so its state takes the whole row -
                      squeezed into the price column it ran into the area. */}
                  <span className="mt-2 grid grid-cols-3 gap-2 text-[0.8rem] text-petrol tabular-nums">
                    {entry.state === "available" ? (
                      <>
                        <span className="font-semibold">
                          {entry.plan.priceFromUsd > 0 ? `$${formatAmount(entry.plan.priceFromUsd)}` : t(dict.card.priceOnRequest)}
                        </span>
                        <span>{areaSqm > 0 ? `${areaSqm} m²` : ""}</span>
                        <span className="text-petrol/80">
                          {entry.plan.priceFromUsd > 0 ? `$${formatAmount(pricePerSqmOf(entry.plan))} / m²` : t(dict.card.priceOnRequest)}
                        </span>
                      </>
                    ) : (
                      <span className="col-span-3 text-[0.76rem] text-petrol/70">
                        {entry.state === "soldOut"
                          ? t(dict.detail.planSold)
                          : entry.state === "unavailable" ? t(dict.card.noAvailability) : t(dict.selection.gone)}
                      </span>
                    )}
                  </span>
                </span>

                <ChevronDown className="size-4 shrink-0 text-petrol/45 print:hidden" />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* --------------------------------- cards --------------------------------- */

function Cards({
  id,
  items,
  onZoom,
  hasDrawing,
}: {
  id: string;
  items: ResolvedItem[];
  onZoom: (index: number) => void;
  hasDrawing: (index: number) => boolean;
}) {
  return (
    <div
      className={cn(
        "grid gap-5",
        // The shared row template the cards subgrid into, on a desktop only.
        "lg:grid-rows-[repeat(6,auto)] lg:gap-x-6 lg:gap-y-0",
        COLUMNS[items.length],
        "print:block",
      )}
    >
      {items.map((entry, index) => (
        <SelectionCard
          key={`${entry.item.projectSlug}/${entry.item.planId}`}
          id={id}
          entry={entry}
          index={index}
          total={items.length}
          onZoom={hasDrawing(index) ? () => onZoom(index) : undefined}
        />
      ))}
    </div>
  );
}

function SelectionCard({
  id,
  entry,
  index,
  total,
  onZoom,
}: {
  id: string;
  entry: ResolvedItem;
  index: number;
  total: number;
  onZoom?: () => void;
}) {
  const { t, locale } = useLocale();
  const { wa, estimate } = useSettings();
  const captureLead = useLeadCapture();

  const { item } = entry;
  const live = entry.state !== "gone" ? entry : null;
  const forSale = entry.state === "available";

  const projectName = live ? live.project.name : item.snapshot.projectName;
  const planName = live ? t(live.plan.name) : item.snapshot.planName;
  const areaSqm = live ? live.plan.areaSqm : item.snapshot.areaSqm;

  // The second price line in the reader's own currency rather than always
  // the lari: this page is one message to one person, so it can be written
  // in theirs. `READER_CURRENCY` says why only two languages switch.
  const local =
    live && forSale && live.plan.priceFromUsd > 0
      ? estimate(live.plan.priceFromUsd, READER_CURRENCY[locale])
      : null;

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(
    t(forSale ? dict.selection.interestEnquiry : dict.selection.similarEnquiry),
    { link: selectionLink(locale, id), project: projectName, unit: planName },
  );
  const lead = leadOf(entry, locale);

  const stamp =
    entry.state === "soldOut"
      ? t(dict.detail.planSold)
      : entry.state === "unavailable"
        ? t(dict.card.noAvailability)
        : entry.state === "gone"
        ? t(dict.selection.gone)
        : null;

  return (
    <article
      id={cardId(index)}
      className={cn(
        // `scroll-mt` clears the fixed header when a glance row jumps here.
        "relative flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-rule bg-surface",
        // Six rows - photo, heading, figures, chips, note, actions - and the
        // parent template is `repeat(6,auto)`. The two must change together.
        "lg:row-span-6 lg:grid lg:grid-rows-subgrid",
        "print:mb-8 print:break-inside-avoid",
      )}
    >
      {/* 1. The photograph, or an honest blank when the project is gone.
          Wider than tall on a phone, where a 4:3 plate is most of the screen
          before a single figure; 4:3 again in the desktop columns. Shorter
          still on paper, which is kept for the figures. */}
      <div className="relative aspect-16/10 overflow-hidden border-b border-rule bg-surface-2 lg:aspect-4/3 print:aspect-5/2">
        {live ? (
          <Image
            src={live.project.image}
            unoptimized={live.project.visibility === "vip"}
            alt={t(live.project.imageAlt)}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className={cn("object-cover", !forSale && "opacity-50")}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center">
            <Building2 className="size-8 text-petrol/30" />
          </span>
        )}

        {/* Where this card sits in the set - the glance list numbers the
            same way - and, when it is no longer for sale, why. */}
        <span className="absolute top-4 right-4 left-4 flex items-start gap-2">
          {total > 1 && (
            <span className="shrink-0 rounded-lg border border-rule bg-surface/90 px-2.5 py-1 text-[0.74rem] font-semibold whitespace-nowrap text-petrol tabular-nums backdrop-blur-md">
              {index + 1} / {total}
            </span>
          )}
          {/* Plain letters, not the letter-spaced eyebrow: in Georgian
              capitals "no longer available" is twice as wide, and a desktop
              column of four cannot hold it on one line. */}
          {stamp && (
            <span className="rounded-lg border border-rule bg-surface/90 px-2.5 py-1 text-[0.74rem] leading-snug font-medium text-petrol backdrop-blur-md">
              {stamp}
            </span>
          )}
        </span>

        {onZoom && (
          <button
            type="button"
            onClick={onZoom}
            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-rule bg-surface/90 px-2.5 py-1.5 text-[0.72rem] font-medium text-petrol backdrop-blur-md transition-colors hover:border-petrol/30 print:hidden"
          >
            <Expand className="size-3.5" />
            {t(dict.selection.viewPlan)}
          </button>
        )}
      </div>

      {/* 2. What and where. */}
      <div className="px-6 pt-6">
        {live && (
          <p className="eyebrow leading-snug text-petrol/70">
            {t(live.project.location)} · {t(live.project.district)}
          </p>
        )}
        <h2 className="mt-3 font-display text-[1.45rem] leading-[1.18] text-balance text-petrol">
          {projectName}
        </h2>
        <p className="mt-1.5 text-[0.95rem] text-petrol/80">{planName}</p>
      </div>

      {/* 3. The figures. No price on an apartment nobody can buy - see
          the project page's floor plans for the same call. */}
      <dl className="mx-6 mt-6 flex flex-col gap-3 border-t border-rule pt-5 text-[0.85rem]">
        {live && forSale && (
          <Figure label={t(dict.card.startingPrice)}>
            <span className="font-display text-[1.3rem] leading-none text-petrol">
              {live.plan.priceFromUsd > 0 ? `$${formatAmount(live.plan.priceFromUsd)}` : t(dict.card.priceOnRequest)}
            </span>
            {local && (
              <span className="mt-1 block text-[0.75rem] text-petrol/70">
                ≈ {local.symbol}
                {formatAmount(local.amount)}
              </span>
            )}
          </Figure>
        )}
        {areaSqm > 0 && (
          <Figure label={t(dict.detail.planArea)}>{areaSqm} m²</Figure>
        )}
        {live && forSale && (
          <Figure label={t(dict.selection.perSqm)}>
            {live.plan.priceFromUsd > 0 ? `$${formatAmount(pricePerSqmOf(live.plan))}` : t(dict.card.priceOnRequest)}
          </Figure>
        )}
        {live && (
          <Figure label={t(dict.detail.handoverLabel)}>
            {live.project.handover
              ? formatHandover(t(dict.card.handover), live.project.handover)
              : t(dict.card.delivered)}
          </Figure>
        )}
      </dl>

      {/* 4. The apartment's own chips. Empty rows still render, so the
          subgrid keeps every card on the same tracks. */}
      <div className="px-6 pt-5">
        {live && live.plan.badges.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {live.plan.badges.map((badge) => (
              <li
                key={badge}
                className="rounded-lg border border-rule px-2.5 py-1 text-[0.7rem] tracking-[0.02em] text-petrol/70"
              >
                {t(planBadgeLabels[badge])}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 5. Why the broker chose it, in their words. */}
      <div className="px-6 pt-5">
        {item.note && (
          <figure className="border-l-2 border-brand-600/45 pl-4">
            <figcaption className="eyebrow text-brand-600">
              {t(dict.selection.ourNote)}
            </figcaption>
            <blockquote className="mt-2.5 text-[0.9rem] leading-relaxed whitespace-pre-line text-petrol/90">
              {item.note}
            </blockquote>
          </figure>
        )}
      </div>

      {/* 6. What to do about it. Pushed to the foot of the card while the
          cards are flex columns (so two tablet cards of unequal length still
          end level); on the desktop subgrid it sits at the top of its shared
          track instead, or a card with no "view the project" link would drop
          its button below its neighbours'. */}
      <div className="mt-auto flex flex-col gap-2.5 px-6 pt-7 pb-6 lg:mt-0 print:hidden">
        <a
          href={wa(enquiryText)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            captureLead({
              channel: "whatsapp",
              placement: "selection",
              project: lead.project,
              unit: lead.unit,
              message: enquiryText,
            })
          }
          // The filled terracotta button only where there is something to
          // buy: on a sold card it would read as one more offer.
          className={cn(
            "group inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-[0.82rem] font-medium tracking-[0.02em] transition-colors duration-300",
            forSale
              ? "bg-brand-600 text-on-brand hover:bg-brand-700"
              : "border border-rule text-petrol hover:border-petrol/30 hover:bg-petrol/4",
          )}
        >
          <WhatsAppIcon className="size-4 shrink-0" />
          {t(forSale ? dict.selection.interested : dict.detail.soldCta)}
        </a>
        {live && (
          <Link
            href={live.project.visibility === "vip"
              ? `/${locale}/s/${id}/projects/${live.project.slug}`
              : `/${locale}/projects/${live.project.slug}`}
            className="group inline-flex items-center justify-center gap-1.5 py-2 text-[0.8rem] font-medium text-petrol/80 transition-colors hover:text-brand-700"
          >
            {t(dict.selection.viewProject)}
            <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        )}
      </div>
    </article>
  );
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-petrol/70">{label}</dt>
      <dd className="text-right text-petrol tabular-nums">{children}</dd>
    </div>
  );
}

/* -------------------------------- contact -------------------------------- */

function ContactPanel({ id }: { id: string }) {
  const { t, locale } = useLocale();
  const { settings, tel, wa } = useSettings();
  const captureLead = useLeadCapture();

  const link = selectionLink(locale, id);
  const enquiryText = fill(t(dict.selection.contactEnquiry), { link });

  return (
    <section className="mx-auto w-full max-w-7xl px-5 pb-24 sm:px-6 lg:pb-32">
      <div className="rounded-3xl border border-rule bg-surface px-6 py-10 text-center sm:px-12 sm:py-12">
        <h2 className="font-display text-[1.6rem] leading-tight text-balance text-petrol sm:text-[2rem]">
          {t(dict.selection.contactTitle)}
        </h2>
        <p className="mt-3 text-[0.92rem] text-petrol/80">
          {t(dict.selection.contactText)}
        </p>

        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row print:hidden">
          <a
            href={wa(enquiryText)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              captureLead({
                channel: "whatsapp",
                placement: "selection",
                message: enquiryText,
              })
            }
            className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-7 py-3.5 text-[0.85rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
          >
            <WhatsAppIcon className="size-4 shrink-0" />
            {t(dict.detail.ctaButton)}
          </a>
          <a
            href={tel}
            onClick={() =>
              captureLead({ channel: "call", placement: "selection" })
            }
            className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-rule px-7 py-3.5 text-[0.85rem] font-medium text-petrol transition-colors duration-300 hover:border-petrol/30 hover:bg-petrol/4"
          >
            <Phone className="size-4 shrink-0" />
            {settings.phoneDisplay}
          </a>
        </div>

        {/* On paper the buttons are gone, so the number and the link are
            written out: a printed selection is still a way back to us. */}
        <p className="mt-6 hidden text-[0.85rem] text-petrol print:block">
          {site.name} · {settings.phoneDisplay} · {link}
        </p>
      </div>
    </section>
  );
}

/* -------------------------------- revoked -------------------------------- */

/**
 * A link the broker has withdrawn.
 *
 * Not a 404: the link was real and the client did nothing wrong, and a
 * "page not found" on a link from their broker reads as a broken site. It
 * says what happened and offers the one useful next step.
 */
export function RevokedView({ id }: { id: string }) {
  const { t, locale } = useLocale();
  const { wa } = useSettings();
  const captureLead = useLeadCapture();

  const enquiryText = fill(t(dict.selection.revokedEnquiry), {
    link: selectionLink(locale, id),
  });

  return (
    <section className="grain relative isolate flex flex-1 items-center pt-24 sm:pt-28">
      <div className="mx-auto w-full max-w-2xl px-5 py-20 text-center sm:px-6 lg:py-28">
        <span className="eyebrow text-brand-600">{t(dict.selection.eyebrow)}</span>
        <h1 className="mt-6 font-display text-[2rem] leading-[1.14] font-medium text-balance text-petrol sm:text-[2.6rem]">
          {t(dict.selection.revokedTitle)}
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[0.95rem] leading-[1.75] text-petrol/80">
          {t(dict.selection.revokedText)}
        </p>
        <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
          <a
            href={wa(enquiryText)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              captureLead({
                channel: "whatsapp",
                placement: "selection",
                message: enquiryText,
              })
            }
            className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-7 py-3.5 text-[0.85rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
          >
            <WhatsAppIcon className="size-4 shrink-0" />
            {t(dict.detail.ctaButton)}
          </a>
          <Link
            href={`/${locale}/projects`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rule px-7 py-3.5 text-[0.85rem] font-medium text-petrol transition-colors duration-300 hover:border-petrol/30 hover:bg-petrol/4"
          >
            {t(dict.nav.projects)}
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
