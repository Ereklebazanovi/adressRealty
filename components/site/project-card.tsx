"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "./locale-context";
import { dict, fill } from "@/lib/dictionary";
import { formatHandover } from "@/lib/i18n";
import { whatsappLink } from "@/lib/site";
import { formatAmount } from "@/lib/utils";
import {
  cityLabels,
  statusLabels,
  unitTypeLabels,
  type Project,
} from "@/lib/data";

export function ProjectCard({ project }: { project: Project }) {
  const { t, locale } = useLocale();

  const city = t(cityLabels[project.city]);
  const detailHref = `/${locale}/projects/${project.slug}`;

  const enquiry = whatsappLink(
    fill(t(dict.card.enquiry), { project: project.name, city }),
  );

  const handover = project.handover
    ? formatHandover(t(dict.card.handover), project.handover)
    : t(dict.card.delivered);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 transition-all duration-500 hover:border-white/20 hover:shadow-[0_32px_70px_-32px_rgba(0,0,0,0.9)]">
      {/* The visual is the primary link; the WhatsApp shortcut below stays
          outside it so the two anchors never nest. */}
      <Link
        href={detailHref}
        className="relative block aspect-4/5 overflow-hidden"
      >
        <Image
          src={project.image}
          alt={t(project.imageAlt)}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-ink-950/40" />

        {/* Status is the only mark on the photograph. */}
        <span className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-ink-950/50 px-3 py-1.5 text-[0.68rem] tracking-[0.08em] text-white/80 backdrop-blur-md">
          <span
            className={
              project.status === "construction"
                ? "size-1.5 rounded-full bg-brand-400"
                : "size-1.5 rounded-full bg-white/70"
            }
          />
          {t(statusLabels[project.status])}
        </span>

        <div className="absolute inset-x-0 bottom-0 p-6">
          <p className="eyebrow text-white/45">{project.developer}</p>
          <h3 className="mt-3 font-display text-[1.6rem] leading-[1.18] text-white">
            {project.name}
          </h3>
          <p className="mt-2.5 text-[0.78rem] tracking-[0.03em] text-white/50">
            {city} · {t(project.district)}
          </p>
        </div>
      </Link>

      <div className="flex flex-1 flex-col px-6 pt-7 pb-6">
        <span className="eyebrow text-white/45">
          {t(dict.card.startingPrice)}
        </span>
        <div className="mt-3.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-[1.75rem] leading-none text-white">
            ${formatAmount(project.priceUsd)}
          </span>
          <span className="text-[0.9rem] leading-none text-white/50">
            ≈ ₾{formatAmount(project.priceGel)}
          </span>
        </div>
        <p className="mt-3 text-[0.78rem] text-white/50">
          {fill(t(dict.card.perSqm), {
            v: `$${formatAmount(project.pricePerSqmUsd)}`,
          })}{" "}
          · {fill(t(dict.card.minArea), { v: project.minAreaSqm })}
        </p>

        <p className="mt-6 text-[0.82rem] leading-relaxed text-white/55">
          {t(project.highlight)}
        </p>

        {/* Hard figures as a quiet spec table — the yield included, so it
            reads as one line of the record rather than a sticker. */}
        <dl className="mt-7 divide-y divide-white/[0.07] border-y border-white/[0.07] text-[0.78rem]">
          <Row label={t(dict.card.roiLabel)}>
            <span className="text-brand-200">{project.roi}</span>
            <span className="text-white/45"> / {t(dict.card.roiPeriod)}</span>
          </Row>
          <Row label={t(dict.detail.handoverLabel)}>{handover}</Row>
          <Row label={t(dict.card.layouts)}>
            {project.unitTypes.map((type) => t(unitTypeLabels[type])).join(" · ")}
          </Row>
        </dl>

        <div className="mt-auto flex items-stretch gap-2 pt-7">
          <Link
            href={detailHref}
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-white/12 px-5 py-3.5 text-[0.82rem] text-white/85 transition-colors duration-300 hover:border-white/30 hover:bg-white/[0.04] hover:text-white"
          >
            {t(dict.card.cta)}
            <ArrowUpRight className="size-4 shrink-0 text-white/40 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>

          <a
            href={enquiry}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(dict.header.whatsappConsult)}
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-white/12 px-4 text-brand-300 transition-colors duration-300 hover:border-white/30 hover:bg-white/[0.04]"
          >
            <WhatsAppIcon className="size-4" />
          </a>
        </div>
      </div>
    </article>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-5 py-3">
      <dt className="shrink-0 text-white/50">{label}</dt>
      <dd className="text-right text-white/85">{children}</dd>
    </div>
  );
}
