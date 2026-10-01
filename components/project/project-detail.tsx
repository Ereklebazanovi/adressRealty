"use client";

import { useState, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Armchair,
  Bitcoin,
  Building2,
  CarFront,
  ConciergeBell,
  Dumbbell,
  Flower2,
  Layers,
  ShieldCheck,
  Store,
  Sun,
  Trees,
  Waves,
} from "lucide-react";
import { Gallery } from "./gallery";
import { FloorPlans } from "./floor-plans";
import { AvailabilityBoard } from "./availability-board";
import { ProjectVideo } from "./project-video";
import { ProjectParking } from "./project-parking";
import { ContactBar } from "./contact-bar";
import { LocationMap } from "./location-map";
import { LeadForm } from "@/components/site/lead-form";
import { useBrokers } from "@/components/site/brokers-context";
import { BrokerCard } from "@/components/site/broker-card";
import { brokersFor } from "@/lib/brokers";
import { Parallax } from "@/components/ui/parallax";
import { WordReveal } from "@/components/ui/word-reveal";
import { Reveal } from "@/components/ui/reveal";
import { useLocale } from "@/components/site/locale-context";
import { useSettings } from "@/components/site/settings-context";
import { dict, fill } from "@/lib/dictionary";
import { formatHandover } from "@/lib/i18n";
import type { Availability } from "@/lib/availability";
import { leadProjectOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import {
  amenityLabels,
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

export function ProjectDetail({
  project,
  availability = null,
  backHref,
}: {
  project: Project;
  backHref?: string;
  /** The apartment board (lib/availability.ts), or `null` for none. */
  availability?: Availability | null;
}) {
  const { t, locale } = useLocale();
  const { gel } = useSettings();
  // The people who sell this building (2026-09-27): attached to it by name,
  // then those who cover every project. See `brokersFor`.
  const brokers = brokersFor(project.slug, useBrokers());

  // Held here rather than inside FloorPlans so the docked bar can quote the
  // layout the visitor is currently looking at. Starts on the first one still
  // for sale; the first row, only when every row is sold.
  const [activePlan, setActivePlan] = useState(() =>
    Math.max(0, project.plans.findIndex((plan) => !plan.soldOut)),
  );

  const location = t(project.location);
  const handover = project.handover
    ? formatHandover(t(dict.card.handover), project.handover)
    : t(dict.card.delivered);

  // The page already opens on `project.image`, full width. Brokers put the
  // main shot first in the gallery as well - naturally - and the gallery
  // leads with its first image at the largest size it has, so the same
  // photograph ran twice in a row. The gallery starts on the next one.
  const gallery = project.gallery.filter((image) => image.src !== project.image);

  return (
    <>
      {/* ------------------------------ Hero ------------------------------ */}
      {/*
       * Masthead on paper, then the photograph beneath it. Reversing the dark
       * build's stack — type over a full-bleed image — is what lets the title
       * be set in Bodoni at a real size instead of being pushed to whatever
       * survives on top of a gradient.
       */}
      <section className="grain relative isolate pt-24 sm:pt-28">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-6">
          <Link
            href={backHref ?? `/${locale}/projects`}
            transitionTypes={["nav-back"]}
            className="inline-flex items-center gap-2.5 text-[0.78rem] tracking-[0.06em] text-petrol/70 transition-colors hover:text-brand-700"
          >
            <ArrowLeft className="size-3.5" />
            {t(dict.detail.back)}
          </Link>
          <div className="mt-9 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <p className="eyebrow text-brand-700">{project.developer}</p>
              <h1 className="mt-5 font-display text-[2rem] leading-[1.14] font-normal tracking-[-0.012em] text-balance text-petrol sm:text-[2.8rem] sm:leading-[1.08] lg:text-[3.3rem]">
                <WordReveal text={project.name} immediate delay={0.15} />
              </h1>
              <p className="mt-4 text-[0.95rem] text-petrol/75">
                {location} · {t(project.district)}
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-rule px-3.5 py-2 text-[0.68rem] tracking-[0.08em] text-petrol/85">
              <span
                className={
                  project.status === "construction"
                    ? "size-1.5 rounded-full bg-brand-600"
                    : "size-1.5 rounded-full bg-petrol/55"
                }
              />
              {t(statusLabels[project.status])}
            </span>
          </div>
          {/* The other half of the shared element; see project-card.tsx. */}
          <ViewTransition
            name={`project-${project.slug}`}
            share="morph"
            default="none"
          >
            <Parallax
              className="mt-10 aspect-16/10 rounded-2xl border border-rule sm:aspect-16/9"
              amount={7}
            >
              <Image
                src={project.image}
                unoptimized={project.visibility === "vip"}
                alt=""
                fill
                preload
                quality={88}
                sizes="(min-width: 1280px) 1100px, 100vw"
                className="object-cover object-center"
              />
            </Parallax>
          </ViewTransition>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-rule pt-8 sm:flex sm:flex-wrap sm:gap-x-14 sm:gap-y-7">
            <Fact
              label={t(dict.card.startingPrice)}
              value={project.priceUsd > 0 ? `$${formatAmount(project.priceUsd)}` : t(project.plans.every((plan) => plan.soldOut) ? dict.card.noAvailability : dict.card.priceOnRequest)}
              note={project.priceUsd > 0 ? `≈ ₾${formatAmount(gel(project.priceUsd))}` : undefined}
            />
            <Fact label={t(dict.detail.handoverLabel)} value={handover} />
            {/* Optional: a developer that states no return gets no row. */}
            {project.roi && (
              <Fact
                label={t(dict.card.roiLabel)}
                value={project.roi}
                note={`/ ${t(dict.card.roiPeriod)}`}
              />
            )}
            <Fact
              label={t(dict.detail.floors)}
              value={String(project.floors)}
              icon={<Layers className="size-3.5" />}
            />
            <Fact
              label={t(dict.detail.planArea)}
              value={project.minAreaSqm > 0 ? fill(t(dict.card.minArea), { v: project.minAreaSqm }) : "-"}
              icon={<Building2 className="size-3.5" />}
            />
          </dl>{" "}
          {/*
           * Settlement, under the figures it qualifies.
           *
           * A hairline pill rather than a coloured banner: it answers a
           * question a minority of visitors have, and the ones who do will
           * find "USDT" by scanning for the letters. One rule, one tint, no
           * fill — the same weight as the facts above it, not more.
           */}
          <p className="mt-7 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border border-brand-600/25 px-4 py-2 text-[0.76rem] tracking-[0.02em] text-petrol/80">
            <Bitcoin className="size-3.5 shrink-0 text-brand-600" />
            {t(dict.detail.crypto)}
            <span className="text-petrol/30">·</span>
            <span className="tabular-nums text-petrol/70">
              {t(dict.detail.cryptoTickers)}
            </span>
          </p>
        </div>
      </section>

      {/* ----------------------------- About ------------------------------ */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="max-w-3xl">
          <div className="flex items-center gap-3.5">
            <span className="h-px w-10 bg-brand-600" />
            <span className="eyebrow text-brand-600">
              {t(dict.detail.aboutHeading)}
            </span>
          </div>
          <p className="mt-7 font-display text-[1.35rem] leading-[1.55] text-petrol/90 text-balance sm:text-[1.6rem]">
            {t(project.about)}
          </p>
        </Reveal>
      </section>

      {/*
       * ---------------------------- Gallery -----------------------------
       *
       * Dropped entirely when there are no photographs, rather than rendered
       * empty. A project is listed the week the agency takes it on and the
       * developer's gallery often arrives later, so this is an ordinary state
       * and not a fault — it used to throw while rendering, which took the
       * whole page down over a folder nobody had sent yet.
       */}
      {gallery.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-5 pb-20 sm:px-6 lg:pb-24">
          <Reveal>
            <SectionLabel text={t(dict.detail.galleryHeading)} />
            <div className="mt-8">
              <Gallery images={gallery} projectName={project.name} />
            </div>
          </Reveal>
        </section>
      )}

      {/* The developer's film, straight after the photographs it extends.
          Absent when the broker has not pasted one - see lib/youtube.ts. */}
      {project.videoId && (
        <section className="mx-auto w-full max-w-7xl px-5 pb-20 sm:px-6 lg:pb-24">
          <Reveal>
            <SectionLabel text={t(dict.detail.videoHeading)} />
            <div className="mx-auto mt-8 max-w-5xl">
              <ProjectVideo videoId={project.videoId} projectName={project.name} />
            </div>
          </Reveal>
        </section>
      )}

      {/* --------------------------- Infrastructure -----------------------
       *
       * Hidden when nothing is selected, like the gallery above: the grid is
       * drawn from a bordered, hairline-divided container, so an empty one is
       * a visible empty box rather than nothing at all.
       */}
      {project.amenities.length > 0 && (
        <section className="border-y border-rule bg-surface-2">
          <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
            <Reveal>
              <SectionLabel text={t(dict.detail.amenitiesHeading)} />
            </Reveal>

            <Reveal
              delay={1}
              className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3"
            >
              {project.amenities.map((amenity) => {
                const Icon = amenityIcons[amenity];
                return (
                  <div
                    key={amenity}
                    className="flex items-center gap-4 bg-surface px-6 py-6 transition-colors duration-500 hover:bg-surface-2"
                  >
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-brand-600">
                      <Icon className="size-[1.05rem]" />
                    </span>
                    <span className="text-[0.9rem] text-petrol/85">
                      {t(amenityLabels[amenity])}
                    </span>
                  </div>
                );
              })}
              {/*
               * Blank cells to finish the last row. The hairlines are the
               * container's `bg-rule` showing through a 1px gap, so a short
               * last row - five amenities in three columns - left a slab of
               * rule colour where the sixth cell would be. Counted per column
               * count, and shown only at the breakpoint that needs them.
               */}
              {Array.from({ length: (3 - (project.amenities.length % 3)) % 3 }, (_, i) => (
                <div key={`fill-lg-${i}`} aria-hidden="true" className="hidden bg-surface lg:block" />
              ))}
              {project.amenities.length % 2 === 1 && (
                <div aria-hidden="true" className="hidden bg-surface sm:max-lg:block" />
              )}
            </Reveal>
          </div>
        </section>
      )}

      {/* ---------------------------- Location ---------------------------- */}
      {/* After the building and before the layouts: an investor who has read
          what it is next asks where it is, and the answer changes whether the
          floor plans are worth reading at all. */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal>
          <SectionLabel text={t(dict.detail.mapHeading)} />
          <div className="mt-8">
            <LocationMap project={project} />
          </div>
        </Reveal>
      </section>

      {/* --------------------------- Floor plans -------------------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <SectionLabel text={t(dict.detail.plansHeading)} />
          <div className="mt-10">
            <FloorPlans
              project={project}
              activeIndex={activePlan}
              onSelect={setActivePlan}
            />
          </div>
        </Reveal>
      </section>

      {/* ---------------------- Availability board ------------------------ */}
      {/* After the layouts, because it answers the next question - which of
          them are left, and where in the building. Only with a board. */}
      {availability && (
        <section className="mx-auto w-full max-w-7xl border-t border-rule px-5 py-20 sm:px-6 lg:py-28">
          <Reveal>
            <SectionLabel text={t(dict.availability.heading)} />
          </Reveal>
          <div className="mt-10">
            <AvailabilityBoard availability={availability} project={project} />
          </div>
        </section>
      )}

      {/* ----------------------------- Parking ---------------------------- */}
      {/* After the apartments, because it is bought with one: the question a
          buyer asks once they have picked a flat. Only when the project has
          any - see `Parking` in lib/data.ts. */}
      {project.parking && (
        <section className="mx-auto w-full max-w-7xl border-t border-rule px-5 py-20 sm:px-6 lg:py-24">
          <Reveal>
            <SectionLabel text={t(dict.detail.parkingHeading)} />
            <div className="mt-10">
              <ProjectParking project={project} parking={project.parking} />
            </div>
          </Reveal>
        </section>
      )}

      {/* ------------------------- Call-back form ------------------------- */}
      {/* The docked bar below is WhatsApp and a phone number. This is the
          same conversation for the visitor who wants neither — and it carries
          the project, so the broker knows what the call is about. The bottom
          padding clears the docked bar on a phone. */}
      <section className="mx-auto w-full max-w-3xl px-5 pb-32 sm:px-6 lg:pb-36">
        {/* A face before the form: the person who will ring back. Shown only
            when the office has attached somebody. */}
        {brokers.length > 0 && (
          <Reveal className="mb-8">
            <SectionLabel text={t(dict.brokers.projectTitle)} />
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {brokers.map((broker) => (
                <BrokerCard key={broker.id} broker={broker} />
              ))}
            </div>
          </Reveal>
        )}
        <Reveal>
          <LeadForm
            placement="contact_section"
            project={leadProjectOf(project, locale)}
            brokers={brokers}
          />
        </Reveal>
      </section>

      <ContactBar
        project={project}
        plan={project.plans[activePlan] ?? project.plans[0]}
      />
    </>
  );
}

function SectionLabel({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="h-px w-10 shrink-0 bg-brand-600" />
      <h2 className="font-display text-[1.6rem] leading-tight font-medium text-petrol sm:text-[2rem]">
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
      <dt className="eyebrow flex items-center gap-1.5 text-petrol/70">
        {icon}
        {label}
      </dt>
      <dd className="mt-2.5 font-display text-lg text-petrol tabular-nums sm:text-xl">
        {value}
      </dd>
      {note && <dd className="mt-1 text-[0.8rem] text-petrol/70">{note}</dd>}
    </div>
  );
}
