"use client";

import { ViewTransition, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Parallax } from "@/components/ui/parallax";
import { ProjectLoop } from "@/components/project/project-loop";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";
import { dict, fill } from "@/lib/dictionary";
import { formatHandover } from "@/lib/i18n";
import { leadProjectOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import { statusLabels, type Project } from "@/lib/data";

export function ProjectCard({
  project,
  eager = false,
  detailHref: suppliedHref,
}: {
  project: Project;
  detailHref?: string;
  /**
   * Load the photograph at once rather than when scrolled to. For the
   * catalogue's first row, where a card photo is the page's largest paint;
   * `loading` rather than `preload` because which card that is depends on
   * the viewport - Next 16's image docs draw exactly that line.
   */
  eager?: boolean;
}) {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { wa, gel } = useSettings();

  const location = t(project.location);
  const detailHref = suppliedHref ?? `/${locale}/projects/${project.slug}`;

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(t(dict.card.enquiry), {
    project: project.name,
    location,
  });
  const enquiry = wa(enquiryText);

  const handover = project.handover
    ? formatHandover(t(dict.card.handover), project.handover)
    : t(dict.card.delivered);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-rule bg-surface transition-all duration-500 hover:border-petrol/25 hover:shadow-[0_24px_50px_-30px_rgba(40,28,18,0.4)]">
      {/*
       * The visual is the primary link; the WhatsApp shortcut below stays
       * outside it so the two anchors never nest.
       *
       * Landscape, not the 4:5 portrait it used to be. Measured 2026-09-26:
       * the portrait photo alone was 435px of a 958px card on a 390px phone
       * and 491px of 973px on a laptop, so one card was taller than either
       * screen - the partners' "too stretched", on both devices they review
       * on. 4:3 on a phone, where the card is narrow and a building needs the
       * height; 3:2 in the three-column grid, where it is wide enough to
       * carry the facade in less. The project page still shows the photograph
       * at full height.
       */}
      <Link
        href={detailHref}
        transitionTypes={["nav-forward"]}
        className="relative block aspect-4/3 overflow-hidden lg:aspect-3/2"
      >
        {/* Shared element. The same name on the detail masthead is what lets
            the browser carry this one photograph across the navigation
            instead of swapping two unrelated images. */}
        <ViewTransition
          name={`project-${project.slug}`}
          share="morph"
          default="none"
        >
          <Parallax className="absolute inset-0" amount={6}>
            <Image
              src={project.image}
              unoptimized={project.visibility === "vip"}
              alt={t(project.imageAlt)}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              loading={eager ? "eager" : undefined}
              className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
            />
            {project.visibility !== "vip" && project.motion?.loop && <ProjectLoop clip={project.motion.loop} card />}
          </Parallax>
        </ViewTransition>

        {/* Status is the only mark left on the photograph — the name and the
            figures moved down onto the paper, where they can be set properly
            instead of fighting a gradient. */}
        <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-scrim/70 px-3 py-1.5 text-[0.68rem] tracking-[0.08em] text-cream backdrop-blur-md">
          <span
            className={
              project.status === "construction"
                ? "size-1.5 rounded-full bg-brand-300"
                : "size-1.5 rounded-full bg-cream/70"
            }
          />
          {t(statusLabels[project.status])}
        </span>
      </Link>

      {/*
       * Tighter than it was - 28px of padding and 20-28px between every block
       * - and tighter in the spacing, not in the type. The readers are fifty
       * and over; the text sizes stay where they were, and what went was air
       * between blocks that already read as separate.
       */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="eyebrow text-petrol/70">{project.developer}</p>
        <h3 className="mt-2.5 font-display text-[1.45rem] leading-[1.18] font-normal text-petrol lg:text-[1.55rem]">
          <Link
            href={detailHref}
            transitionTypes={["nav-forward"]}
            className="transition-colors hover:text-brand-700"
          >
            {project.name}
          </Link>
        </h3>
        <p className="mt-1.5 text-[0.8rem] text-petrol/70">
          {location} · {t(project.district)}
        </p>

        <p className="mt-3.5 text-[0.82rem] leading-relaxed text-petrol/75">
          {t(project.highlight)}
        </p>

        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-[1.75rem] leading-none text-petrol tabular-nums lg:text-[1.85rem]">
            {project.priceUsd > 0 ? `$${formatAmount(project.priceUsd)}` : t(project.plans.every((plan) => plan.soldOut) ? dict.card.noAvailability : dict.card.priceOnRequest)}
          </span>
          <span className="text-[0.9rem] leading-none text-petrol/70 tabular-nums">
            {project.priceUsd > 0 ? `≈ ₾${formatAmount(gel(project.priceUsd))}` : ""}
          </span>
        </div>

        {/*
         * Four figures in a grid, a label over each, rather than a four-row
         * spec table.
         *
         * The table set every fact at 0.78rem on one line with its label, so
         * the eye had to read across each row to find the number - and the
         * readers here are fifty and over, on a phone. Stacked, the number is
         * the larger thing and a glance down two columns finds all four.
         *
         * The layouts row is gone from the card. Its values are broker-written
         * sentences ("Studio with a sea panorama"), so even three of them and
         * a count made one row into a paragraph, and the project page lists
         * every layout with its drawing one tap away. The old row captioned
         * "Starting price" also held the per-m² rate and the area, not a
         * starting price - each now has its own label.
         */}
        <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-rule pt-4">
          {/* ROI is optional; without it the floor count keeps the grid at
              four, rather than one fact sitting alone on the last row. */}
          {project.roi ? (
            <Fact label={t(dict.card.roiLabel)}>
              <span className="text-brand-700">{project.roi}</span>
              <span className="text-[0.75rem] text-petrol/70"> / {t(dict.card.roiPeriod)}</span>
            </Fact>
          ) : (
            <Fact label={t(dict.detail.floors)}>{project.floors}</Fact>
          )}
          <Fact label={t(dict.detail.handoverLabel)}>{handover}</Fact>
          <Fact label={t(dict.card.perSqmLabel)}>
            {project.pricePerSqmUsd > 0 ? `$${formatAmount(project.pricePerSqmUsd)}` : t(dict.card.priceOnRequest)}
          </Fact>
          <Fact label={t(dict.detail.planArea)}>
            {project.minAreaSqm > 0 ? fill(t(dict.card.minArea), { v: project.minAreaSqm }) : "-"}
          </Fact>
        </dl>

        <div className="mt-auto flex items-stretch gap-2 pt-5">
          <Link
            href={detailHref}
            transitionTypes={["nav-forward"]}
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rule px-4 py-3 text-[0.82rem] text-petrol/85 transition-colors duration-300 hover:border-petrol/30 hover:bg-petrol/[0.04] hover:text-petrol"
          >
            {t(dict.card.cta)}
            <ArrowUpRight className="size-4 shrink-0 text-petrol/70 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>

          <a
            href={enquiry}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(dict.header.whatsappConsult)}
            onClick={() =>
              captureLead({
                channel: "whatsapp",
                placement: "project_card",
                project: leadProjectOf(project, locale),
                message: enquiryText,
              })
            }
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-rule px-4 text-brand-700 transition-colors duration-300 hover:border-petrol/30 hover:bg-petrol/[0.04]"
          >
            <WhatsAppIcon className="size-4" />
          </a>
        </div>
      </div>
    </article>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.72rem] leading-snug text-petrol/70">{label}</dt>
      <dd className="mt-1 text-[0.95rem] leading-snug text-petrol tabular-nums">
        {children}
      </dd>
    </div>
  );
}
