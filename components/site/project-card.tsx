"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, TrendingUp } from "lucide-react";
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
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 transition-all duration-500 hover:border-white/20 hover:shadow-[0_32px_70px_-32px_rgba(0,0,0,0.95)]">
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
          className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/25 to-ink-950/45" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-ink-950/55 px-3 py-1.5 text-[0.68rem] tracking-[0.08em] text-white/80 backdrop-blur-md">
            <span
              className={
                project.status === "construction"
                  ? "size-1.5 rounded-full bg-brand-400"
                  : "size-1.5 rounded-full bg-white/70"
              }
            />
            {t(statusLabels[project.status])}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/15 px-3 py-1.5 text-[0.68rem] font-medium tracking-[0.04em] text-brand-100 backdrop-blur-md">
            <TrendingUp className="size-3" />
            ROI {project.roi}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="eyebrow text-white/45">{project.developer}</p>
          <h3 className="mt-2.5 font-display text-2xl leading-tight text-white">
            {project.name}
          </h3>
          <p className="mt-2 text-[0.8rem] text-white/55">
            {city} · {t(project.district)}
          </p>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div>
          <span className="eyebrow text-white/35">
            {t(dict.card.startingPrice)}
          </span>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[1.6rem] leading-none text-white">
              ${formatAmount(project.priceUsd)}
            </span>
            <span className="text-[0.85rem] text-white/45">
              ≈ ₾{formatAmount(project.priceGel)}
            </span>
          </div>
          <p className="mt-2 text-[0.75rem] text-white/35">
            {fill(t(dict.card.perSqm), {
              v: `$${formatAmount(project.pricePerSqmUsd)}`,
            })}{" "}
            · {fill(t(dict.card.minArea), { v: project.minAreaSqm })}
          </p>
        </div>

        <div className="my-5 h-px bg-white/8" />

        <div className="flex flex-wrap gap-1.5">
          {project.unitTypes.map((type) => (
            <span
              key={type}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-[0.72rem] text-white/60"
            >
              {t(unitTypeLabels[type])}
            </span>
          ))}
        </div>

        <p className="mt-4 flex items-start gap-2 text-[0.78rem] leading-relaxed text-white/45">
          <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-brand-400/80" />
          <span>
            <span className="text-white/65">{handover}</span>
            <span className="mt-1 block">{t(project.highlight)}</span>
          </span>
        </p>

        <div className="mt-6 flex items-stretch gap-2">
          <Link
            href={detailHref}
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-white/12 px-4 py-3.5 text-[0.82rem] text-white/85 transition-all duration-300 hover:border-brand-500/50 hover:bg-brand-500/10 hover:text-white"
          >
            {t(dict.card.cta)}
            <ArrowUpRight className="size-4 shrink-0 text-white/40 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>

          <a
            href={enquiry}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(dict.header.whatsappConsult)}
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-white/12 px-4 text-brand-300 transition-all duration-300 hover:border-brand-500/50 hover:bg-brand-500/10"
          >
            <WhatsAppIcon className="size-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
