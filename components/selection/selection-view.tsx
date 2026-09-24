"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, Expand, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { Lightbox, type LightboxImage } from "@/components/project/lightbox";
import { useLocale } from "@/components/site/locale-context";
import { useSettings } from "@/components/site/settings-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { planBadgeLabels } from "@/lib/data";
import { dict, fill } from "@/lib/dictionary";
import { formatHandover, localeUrl, type Locale } from "@/lib/i18n";
import { leadProjectOf, leadUnitOf, type LeadProject, type LeadUnit } from "@/lib/leads";
import { pricePerSqmOf, type ResolvedItem } from "@/lib/selections";
import { site } from "@/lib/site";
import { cn, formatAmount } from "@/lib/utils";

/**
 * The personal selection page, below the header.
 *
 * Read on a phone, nearly always: the link arrives in WhatsApp. So the
 * apartments are a swipeable row there - one card and the edge of the next,
 * which is what tells a thumb there is more - and become columns only where
 * columns fit. On a desktop the columns are a CSS subgrid: every card's rows
 * share tracks, so a long project name or a three-line note in one card does
 * not push its price out of line with its neighbours'. That alignment is the
 * comparison; without it the eye has to hunt.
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
  items: ResolvedItem[];
};

/** Static class names, so Tailwind can see them. */
const DESKTOP_COLUMNS: Record<number, string> = {
  1: "lg:mx-auto lg:max-w-md lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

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
        <div className="mx-auto w-full max-w-7xl px-5 pt-10 pb-12 sm:px-6 lg:pt-16 lg:pb-16">
          <span className="eyebrow text-brand-600">
            {t(dict.selection.eyebrow)} · {site.name}
          </span>
          <h1 className="mt-6 max-w-4xl font-display text-[2.1rem] leading-[1.12] font-medium tracking-[-0.015em] text-balance text-petrol sm:text-[2.8rem] lg:text-[3.4rem]">
            {heading}
          </h1>
          {/* The broker's own words, as they wrote them - line breaks kept,
              because a note typed into a panel is a small letter, not a
              paragraph of copy. */}
          {intro && (
            <p className="mt-7 max-w-2xl text-[1rem] leading-[1.75] whitespace-pre-line text-petrol/80">
              {intro}
            </p>
          )}
          {prepared && (
            <p className="mt-6 text-[0.78rem] text-petrol/70">
              {fill(t(dict.selection.prepared), { date: prepared })}
            </p>
          )}
        </div>
      </section>

      {/* -------------------------- Apartments -------------------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-6 lg:pb-24">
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

      {!one && <Compare items={items} />}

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
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const many = items.length > 1;

  /** Which card the swipe row has come to rest on, for the "2 / 3" under it. */
  const onScroll = () => {
    const row = scroller.current;
    if (!row) return;
    const cards = Array.from(row.children) as HTMLElement[];
    let nearest = 0;
    cards.forEach((card, index) => {
      if (
        Math.abs(card.offsetLeft - row.offsetLeft - row.scrollLeft) <
        Math.abs(cards[nearest].offsetLeft - row.offsetLeft - row.scrollLeft)
      ) {
        nearest = index;
      }
    });
    setActive(nearest);
  };

  return (
    <>
      <div
        ref={scroller}
        onScroll={many ? onScroll : undefined}
        className={cn(
          // Phone: a snapping row that runs to the screen's edges, so the
          // next card shows at the side. Desktop: the columns, on a shared
          // row template the cards subgrid into.
          many &&
            "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden",
          "lg:mx-0 lg:grid lg:grid-rows-[repeat(6,auto)] lg:gap-x-6 lg:gap-y-0 lg:overflow-visible lg:px-0 lg:pb-0",
          DESKTOP_COLUMNS[items.length],
          // Paper has no swipe: every card, one under the other.
          "print:mx-0 print:block print:overflow-visible print:px-0",
        )}
      >
        {items.map((entry, index) => (
          <SelectionCard
            key={`${entry.item.projectSlug}/${entry.item.planId}`}
            id={id}
            entry={entry}
            onZoom={hasDrawing(index) ? () => onZoom(index) : undefined}
            className={cn(
              many && "w-[84%] shrink-0 snap-start sm:w-[58%]",
              "lg:w-auto",
            )}
          />
        ))}
      </div>

      {many && (
        <p
          aria-hidden
          className="mt-4 text-center text-[0.75rem] text-petrol/70 tabular-nums lg:hidden print:hidden"
        >
          {active + 1} / {items.length}
        </p>
      )}
    </>
  );
}

function SelectionCard({
  id,
  entry,
  onZoom,
  className,
}: {
  id: string;
  entry: ResolvedItem;
  onZoom?: () => void;
  className?: string;
}) {
  const { t, locale } = useLocale();
  const { wa, gel } = useSettings();
  const captureLead = useLeadCapture();

  const { item } = entry;
  const live = entry.state !== "gone" ? entry : null;
  const forSale = entry.state === "available";

  const projectName = live ? live.project.name : item.snapshot.projectName;
  const planName = live ? t(live.plan.name) : item.snapshot.planName;
  const areaSqm = live ? live.plan.areaSqm : item.snapshot.areaSqm;

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(
    t(forSale ? dict.selection.interestEnquiry : dict.selection.similarEnquiry),
    { link: selectionLink(locale, id), project: projectName, unit: planName },
  );
  const lead = leadOf(entry, locale);

  const stamp =
    entry.state === "soldOut"
      ? t(dict.detail.planSold)
      : entry.state === "gone"
        ? t(dict.selection.gone)
        : null;

  return (
    <article
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border border-rule bg-surface",
        // Six rows - photo, heading, figures, chips, note, actions - and the
        // parent template is `repeat(6,auto)`. The two must change together.
        "lg:row-span-6 lg:grid lg:grid-rows-subgrid",
        "print:mb-8 print:w-full print:break-inside-avoid",
        className,
      )}
    >
      {/* 1. The photograph, or an honest blank when the project is gone. */}
      {/* Shorter on paper: at a full page width a 4:3 photograph is most of
          the sheet, and the figures are what a printed copy is kept for. */}
      <div className="relative aspect-4/3 overflow-hidden border-b border-rule bg-surface-2 print:aspect-[5/2]">
        {live ? (
          <Image
            src={live.project.image}
            alt={t(live.project.imageAlt)}
            fill
            sizes="(min-width: 1024px) 25vw, 84vw"
            className={cn("object-cover", !forSale && "opacity-50")}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center">
            <Building2 className="size-8 text-petrol/30" />
          </span>
        )}

        {stamp && (
          <span className="eyebrow absolute top-4 left-4 rounded-lg border border-rule bg-surface/90 px-2.5 py-1.5 text-petrol backdrop-blur-md">
            {stamp}
          </span>
        )}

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
              ${formatAmount(live.plan.priceFromUsd)}
            </span>
            <span className="mt-1 block text-[0.75rem] text-petrol/70">
              ≈ ₾{formatAmount(gel(live.plan.priceFromUsd))}
            </span>
          </Figure>
        )}
        {areaSqm > 0 && (
          <Figure label={t(dict.detail.planArea)}>{areaSqm} m²</Figure>
        )}
        {live && forSale && (
          <Figure label={t(dict.selection.perSqm)}>
            ${formatAmount(pricePerSqmOf(live.plan))}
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
          cards are a flex row; on the desktop subgrid it sits at the top of
          its shared track instead, or a card with no "view the project" link
          would drop its button below its neighbours'. */}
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
            href={`/${locale}/projects/${live.project.slug}`}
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

/* -------------------------------- compare -------------------------------- */

/**
 * The same figures as a table, apartments across and facts down.
 *
 * On a phone it is the one place all of them are on screen at once - the
 * cards above are a row you swipe through. The label column stays put while
 * the rest scrolls sideways, so a figure never loses its name.
 */
function Compare({ items }: { items: ResolvedItem[] }) {
  const { t } = useLocale();
  const { gel } = useSettings();

  const stateLabel = (entry: ResolvedItem) =>
    entry.state === "soldOut"
      ? t(dict.detail.planSold)
      : t(dict.selection.gone);

  const rows: { label: string; cell: (entry: ResolvedItem) => ReactNode }[] = [
    {
      label: t(dict.card.startingPrice),
      cell: (entry) =>
        entry.state === "available" ? (
          <>
            <span className="block text-petrol">
              ${formatAmount(entry.plan.priceFromUsd)}
            </span>
            <span className="block text-[0.72rem] text-petrol/70">
              ≈ ₾{formatAmount(gel(entry.plan.priceFromUsd))}
            </span>
          </>
        ) : (
          <span className="eyebrow text-petrol/70">{stateLabel(entry)}</span>
        ),
    },
    {
      label: t(dict.detail.planArea),
      cell: (entry) => {
        const area =
          entry.state === "gone" ? entry.item.snapshot.areaSqm : entry.plan.areaSqm;
        return area > 0 ? `${area} m²` : "-";
      },
    },
    {
      label: t(dict.selection.perSqm),
      cell: (entry) =>
        entry.state === "available"
          ? `$${formatAmount(pricePerSqmOf(entry.plan))}`
          : "-",
    },
    {
      label: t(dict.detail.handoverLabel),
      cell: (entry) =>
        entry.state === "gone"
          ? "-"
          : entry.project.handover
            ? formatHandover(t(dict.card.handover), entry.project.handover)
            : t(dict.card.delivered),
    },
    {
      label: t(dict.search.location),
      cell: (entry) =>
        entry.state === "gone"
          ? "-"
          : `${t(entry.project.location)} · ${t(entry.project.district)}`,
    },
  ];

  return (
    <section className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-6 lg:pb-24 print:break-before-page">
      <h2 className="eyebrow text-brand-600">{t(dict.selection.compareHeading)}</h2>
      <div className="-mx-5 mt-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[34rem] border-collapse text-left text-[0.84rem]">
          <thead>
            <tr className="border-b border-rule">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-ivory py-3 pr-4 align-bottom text-[0.72rem] font-normal text-petrol/70"
              >
                {t(dict.selection.rowApartment)}
              </th>
              {items.map((entry) => (
                <th
                  key={`${entry.item.projectSlug}/${entry.item.planId}`}
                  scope="col"
                  className="py-3 pr-4 align-bottom font-normal"
                >
                  <span className="block font-display text-[1.05rem] leading-tight text-petrol">
                    {entry.state === "gone"
                      ? entry.item.snapshot.projectName
                      : entry.project.name}
                  </span>
                  <span className="mt-0.5 block text-[0.78rem] text-petrol/80">
                    {entry.state === "gone"
                      ? entry.item.snapshot.planName
                      : t(entry.plan.name)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-rule">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-ivory py-3.5 pr-4 align-top font-normal whitespace-nowrap text-petrol/70"
                >
                  {row.label}
                </th>
                {items.map((entry) => (
                  <td
                    key={`${entry.item.projectSlug}/${entry.item.planId}`}
                    className="py-3.5 pr-4 align-top text-petrol tabular-nums"
                  >
                    {row.cell(entry)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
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
