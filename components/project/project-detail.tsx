"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Armchair,
  Building2,
  CarFront,
  ConciergeBell,
  Dumbbell,
  Flower2,
  Layers,
  ShieldCheck,
  Store,
  Sun,
  TrendingUp,
  Trees,
  Waves,
} from "lucide-react";
import { Gallery } from "./gallery";
import { FloorPlans } from "./floor-plans";
import { Reveal } from "@/components/ui/reveal";
import { useLocale } from "@/components/site/locale-context";
import { dict, fill } from "@/lib/dictionary";
import { formatHandover } from "@/lib/i18n";
import { formatAmount } from "@/lib/utils";
import {
  amenityLabels,
  cityLabels,
  statusLabels,
  type Amenity,
  type Project,
} from "@/lib/data";

const amenityIcons: Record<Amenity, typeof Waves> = {
  pool: Waves,
  parking: CarFront,
  spa: Flower2,
  fitness: Dumbbell,
  concierge: ConciergeBell,
  security: ShieldCheck,
  lobby: Armchair,
  rooftop: Sun,
  garden: Trees,
  commercial: Store,
};

export function ProjectDetail({ project }: { project: Project }) {
  const { t, locale } = useLocale();

  const city = t(cityLabels[project.city]);
  const handover = project.handover
    ? formatHandover(t(dict.card.handover), project.handover)
    : t(dict.card.delivered);

  return (
    <>
      {/* ------------------------------ Hero ------------------------------ */}
      <section className="grain relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden pt-32">
        <Image
          src={project.image}
          alt=""
          fill
          preload
          quality={90}
          sizes="100vw"
          className="-z-20 object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink-950/92 via-ink-950/60 to-ink-950" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_0%,transparent_20%,rgba(10,11,13,0.85)_100%)]" />

        <div className="mx-auto w-full max-w-7xl px-5 pb-14 sm:px-6 lg:pb-20">
          <Link
            href={`/${locale}#projects`}
            className="inline-flex items-center gap-2.5 text-[0.78rem] tracking-[0.06em] text-white/50 transition-colors hover:text-brand-200"
          >
            <ArrowLeft className="size-3.5" />
            {t(dict.detail.back)}
          </Link>

          <div className="mt-8 flex flex-wrap items-center gap-2.5">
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

          <p className="eyebrow mt-7 text-brand-200/90">{project.developer}</p>
          <h1 className="mt-4 font-display text-[2.1rem] leading-[1.12] font-medium tracking-[-0.01em] text-white text-balance sm:text-5xl lg:text-[3.4rem]">
            {project.name}
          </h1>
          <p className="mt-4 text-[0.95rem] text-white/60">
            {city} · {t(project.district)}
          </p>

          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-7 sm:flex sm:flex-wrap sm:gap-x-14">
            <Fact
              label={t(dict.card.startingPrice)}
              value={`$${formatAmount(project.priceUsd)}`}
              note={`≈ ₾${formatAmount(project.priceGel)}`}
            />
            <Fact label={t(dict.detail.handoverLabel)} value={handover} />
            <Fact
              label={t(dict.detail.floors)}
              value={String(project.floors)}
              icon={<Layers className="size-3.5" />}
            />
            <Fact
              label={t(dict.detail.planArea)}
              value={fill(t(dict.card.minArea), { v: project.minAreaSqm })}
              icon={<Building2 className="size-3.5" />}
            />
          </dl>
        </div>
      </section>

      {/* ----------------------------- About ------------------------------ */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="max-w-3xl">
          <div className="flex items-center gap-3.5">
            <span className="h-px w-10 bg-brand-500" />
            <span className="eyebrow text-brand-200/90">
              {t(dict.detail.aboutHeading)}
            </span>
          </div>
          <p className="mt-7 font-display text-[1.35rem] leading-[1.55] text-white/85 text-balance sm:text-[1.6rem]">
            {t(project.about)}
          </p>
        </Reveal>
      </section>

      {/* ---------------------------- Gallery ----------------------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 pb-20 sm:px-6 lg:pb-24">
        <Reveal>
          <SectionLabel text={t(dict.detail.galleryHeading)} />
          <div className="mt-8">
            <Gallery images={project.gallery} projectName={project.name} />
          </div>
        </Reveal>
      </section>

      {/* -------------------------- Infrastructure ------------------------ */}
      <section className="border-y border-white/8 bg-ink-900/40">
        <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionLabel text={t(dict.detail.amenitiesHeading)} />
          </Reveal>

          <Reveal
            delay={1}
            className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/8 sm:grid-cols-2 lg:grid-cols-3"
          >
            {project.amenities.map((amenity) => {
              const Icon = amenityIcons[amenity];
              return (
                <div
                  key={amenity}
                  className="flex items-center gap-4 bg-ink-850 px-6 py-6 transition-colors duration-500 hover:bg-ink-800"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
                    <Icon className="size-[1.05rem]" />
                  </span>
                  <span className="text-[0.9rem] text-white/80">
                    {t(amenityLabels[amenity])}
                  </span>
                </div>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* --------------------------- Floor plans -------------------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <SectionLabel text={t(dict.detail.plansHeading)} />
          <div className="mt-10">
            <FloorPlans project={project} />
          </div>
        </Reveal>
      </section>
    </>
  );
}

function SectionLabel({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="h-px w-10 shrink-0 bg-brand-500" />
      <h2 className="font-display text-[1.6rem] leading-tight font-medium text-white sm:text-[2rem]">
        {text}
      </h2>
    </div>
  );
}

function Fact({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <dt className="eyebrow flex items-center gap-1.5 text-white/35">
        {icon}
        {label}
      </dt>
      <dd className="mt-2.5 font-display text-lg text-white sm:text-xl">
        {value}
      </dd>
      {note && (
        <dd className="mt-1 text-[0.8rem] text-white/45">{note}</dd>
      )}
    </div>
  );
}
