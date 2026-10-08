"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Expand, Info, Ruler } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { useSettings } from "@/components/site/settings-context";
import { dict, fill } from "@/lib/dictionary";
import { leadProjectOf, leadUnitOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import { planBadgeLabels, type Project, type UnitPlan } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Lightbox } from "./lightbox";

/**
 * The apartments in a project, one card each.
 *
 * This was a tab strip over five schematic SVG layouts drawn from a fixed
 * grid — a studio, a 1+1, a 2+1, a 3+1 and a penthouse, the same five
 * rectangles for every building in the portfolio. It could not show a villa,
 * a duplex or an apartment sold on its view, and it never showed the drawing
 * the developer actually supplies.
 *
 * A card now carries what a buyer asks for in order: what it is called, what
 * the drawing looks like, how big it is, what it costs in both currencies,
 * and a WhatsApp message already naming this apartment in this project.
 *
 * `activeIndex` stays because the docked enquiry bar quotes one apartment and
 * has to know which. Choosing a card sets it; the ring on the chosen card is
 * what makes the bar's figures explicable when the visitor scrolls down to it.
 *
 * A sold apartment keeps its card, stamped, in the broker's order - the rows
 * are content and are never re-sorted. It cannot become the bar's apartment:
 * a bar docked under a price nobody can pay is an enquiry that starts wrong.
 */
export function FloorPlans({
  project,
  activeIndex,
  onSelect,
}: {
  project: Project;
  /** Owned by ProjectDetail, which also feeds the docked enquiry bar. */
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const { t } = useLocale();
  const [zoomed, setZoomed] = useState<number | null>(null);

  /*
   * Only the apartments that have a drawing go into the viewer, and the map
   * back is what the cards open it with. Numbering the viewer over all the
   * apartments instead would mean "3 / 7" on a project where four of the
   * seven have nothing to show, and arrow keys landing on blanks.
   */
  const drawings = project.plans.flatMap((plan, index) =>
    plan.planImage
      ? [{ index, src: plan.planImage, alt: `${project.name} - ${t(plan.name)}` }]
      : [],
  );
  const zoomIndexOf = (planIndex: number) =>
    drawings.findIndex((drawing) => drawing.index === planIndex);

  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-2 lg:gap-6">
        {project.plans.map((plan, index) => (
          <PlanCard
            key={`${index}-${plan.areaSqm}`}
            project={project}
            plan={plan}
            selected={index === activeIndex}
            onSelect={() => {
              if (!plan.soldOut) onSelect(index);
            }}
            onZoom={
              plan.planImage ? () => setZoomed(zoomIndexOf(index)) : undefined
            }
          />
        ))}
      </div>

      <p className="mt-7 flex items-start gap-2.5 text-[0.78rem] leading-relaxed text-petrol/70">
        <Info className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        {t(dict.detail.plansNote)}
      </p>

      <Lightbox
        images={drawings}
        index={zoomed}
        onIndex={setZoomed}
        label={t(dict.detail.plansHeading)}
      />
    </div>
  );
}

function PlanCard({
  project,
  plan,
  selected,
  onSelect,
  onZoom,
}: {
  project: Project;
  plan: UnitPlan;
  selected: boolean;
  onSelect: () => void;
  /** Absent when this apartment has no drawing to open. */
  onZoom?: () => void;
}) {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { wa, gel } = useSettings();

  const name = t(plan.name);
  const sold = plan.soldOut;

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(
    t(sold ? (plan.boardPlan ? dict.detail.unavailableEnquiry : dict.detail.soldEnquiry) : dict.detail.unitEnquiry),
    {
      project: project.name,
      location: t(project.location),
      unit: name,
      area: plan.areaSqm,
    },
  );

  return (
    <article
      onFocusCapture={onSelect}
      onMouseDown={onSelect}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border bg-surface transition-colors duration-500",
        selected
          ? "border-brand-600/45"
          : "border-rule hover:border-petrol/25",
      )}
    >
      {/* Over the drawing's corner, so it is the first thing read about this
          apartment rather than something found under the price. */}
      {sold && (
        <span className="eyebrow pointer-events-none absolute top-4 left-4 z-10 rounded-lg border border-rule bg-surface/90 px-2.5 py-1.5 text-petrol backdrop-blur-md">
          {t(plan.boardPlan ? dict.card.noAvailability : dict.detail.planSold)}
        </span>
      )}

      {/* The drawing, or an honest note that it is not published yet. */}
      {onZoom ? (
        <button
          type="button"
          onClick={onZoom}
          aria-label={`${name} - ${t(dict.detail.planZoom)}`}
          className="group relative aspect-4/3 w-full overflow-hidden border-b border-rule bg-surface-2"
        >
          <Image
            src={plan.planImage}
            unoptimized={plan.planImage.startsWith("/api/vip-media/")}
            alt={`${project.name} - ${name}`}
            fill
            sizes="(min-width: 640px) 50vw, 100vw"
            // A drawing is contained, never cropped: the corner of a plan is
            // a room, not background. Faded when sold - still worth opening,
            // no longer the thing on offer.
            className={cn(
              "object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-[1.03]",
              sold && "opacity-50",
            )}
          />
          <span className="absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-lg border border-rule bg-surface/85 text-petrol/70 opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
            <Expand className="size-4" />
          </span>
        </button>
      ) : (
        <p className="flex aspect-4/3 w-full flex-col items-center justify-center gap-3 border-b border-dashed border-rule bg-surface-2 px-6 text-center text-[0.78rem] leading-relaxed text-petrol/70">
          <Ruler className="size-5 text-petrol/30" />
          {t(dict.detail.planNoImage)}
        </p>
      )}

      <div className="flex flex-1 flex-col px-6 py-6 sm:px-7">
        <h3 className="font-display text-[1.3rem] leading-[1.22] font-normal text-balance text-petrol">
          {name}
        </h3>

        {plan.badges.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {plan.badges.map((badge) => (
              <li
                key={badge}
                className="rounded-lg border border-rule px-2.5 py-1 text-[0.7rem] tracking-[0.02em] text-petrol/70"
              >
                {t(planBadgeLabels[badge])}
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-4 border-t border-rule pt-5">
          <div>
            <dt className="eyebrow text-petrol/70">{t(dict.detail.planArea)}</dt>
            <dd className="mt-2 font-display text-xl text-petrol tabular-nums">
              {plan.areaSqm} m²
            </dd>
          </div>
          {/* No price on a sold card. "Starting price" over a figure nobody
              can pay is the one line on the page that would be untrue. */}
          {!sold && (
            <div>
              <dt className="eyebrow text-petrol/70">
                {t(dict.card.startingPrice)}
              </dt>
              <dd className="mt-2 font-display text-xl text-petrol tabular-nums">
                {plan.priceFromUsd > 0 ? `$${formatAmount(plan.priceFromUsd)}` : t(dict.card.priceOnRequest)}
              </dd>
              <dd className="mt-1 text-[0.78rem] text-petrol/70 tabular-nums">
                {plan.priceFromUsd > 0 ? `≈ ₾${formatAmount(gel(plan.priceFromUsd))}` : ""}
              </dd>
            </div>
          )}
        </dl>

        {/* The whole reason the cards exist rather than a tab strip: one
            apartment, one message, already written. `mt-auto` on the wrapper
            keeps the buttons on a row of cards aligned when one apartment
            carries four chips and its neighbour carries none. */}
        <div className="mt-auto pt-7">
          <a
            href={wa(enquiryText)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              captureLead({
                channel: "whatsapp",
                placement: "floor_plans",
                project: leadProjectOf(project, locale),
                unit: leadUnitOf(plan, locale),
                message: enquiryText,
              })
            }
            // Outlined when sold: the filled terracotta button is the primary
            // action on a card for sale, and a row of them would make the
            // sold card read as just another one.
            className={cn(
              "group inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-[0.82rem] font-medium tracking-[0.02em] transition-colors duration-300",
              sold
                ? "border border-rule text-petrol hover:border-petrol/30 hover:bg-petrol/4"
                : "bg-brand-600 text-on-brand hover:bg-brand-700",
            )}
          >
            <WhatsAppIcon className="size-4 shrink-0" />
            {t(sold ? dict.detail.soldCta : dict.detail.ctaButton)}
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
