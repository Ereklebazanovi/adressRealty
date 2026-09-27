"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import {
  ArrowRight,
  Handshake,
  LayoutGrid,
  Lock,
  MapPinned,
  Plane,
  Scale,
  Sparkles,
} from "lucide-react";
import { SearchFields } from "./search-bar";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import type { Localized } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The hero's search card, with three faces: the catalogue search, VIP and
 * the tour. (The third face, VIP, and the tour losing the word "VIP", are
 * 2026-09-27: VIP became its own product, and the call asked for everything
 * to revolve around this card.)
 *
 * ## Why the tour is here
 *
 * The client's call (Gubi, 2026-09-24, on a phone, with this block circled
 * on a screenshot): the card is the site's engine, and the tour has to be in
 * it. He was right about the problem. On a phone the header's accented Tour
 * pill is inside the hamburger and the home page's tour section is the
 * second-to-last thing on it, so the offer with the highest value was the
 * one a mobile visitor was least likely to meet.
 *
 * ## Why two tabs, and not a badge beside the search
 *
 * A badge or banner next to the fields is a second brand-coloured button
 * next to Search, and the card starts arguing about where to press - the
 * same reason the header draws its Tour item as a pill and not a filled
 * button. Tabs give each face one primary action in the same place: Search,
 * or Book.
 *
 * The tour face shows its pitch before it navigates rather than the tab
 * being a link. A control announced as a tab that throws the visitor onto
 * another page is a link in disguise, and "Book" is a fairer ask once the
 * three things the tour is have been read.
 *
 * ## Why the tab row is on top
 *
 * On a phone the headline and subtitle push this card down, and what makes
 * it into the first screen is its top edge. The tabs are the part that has
 * to be seen, so they are the part that is highest.
 *
 * ## Why the two faces share one grid cell
 *
 * Both are always rendered, stacked in one cell, and the hidden one is
 * `invisible` and `inert`. The card is therefore as tall as the taller face
 * whichever is showing, and switching never changes its height. The hero is
 * bottom-anchored, so a card that grew or shrank would move the headline
 * above it on every tap.
 *
 * The plate is dark in both themes, so the literals here are the same ones
 * the search fields use on it; theme tokens stop at the hero's edge.
 */

type Face = "projects" | "vip" | "tour";

const FACES: readonly Face[] = ["projects", "vip", "tour"];

/**
 * What the VIP face may know: how many projects and where (`vipGlanceOf`),
 * and the VIP page's own title and benefit titles, which are panel content -
 * so the face and the page it opens can never describe VIP differently.
 */
export type VipGlance = {
  count: number;
  locations: Localized[];
  title: Localized;
  points: Localized[];
};

/**
 * One glint, once, after the card has faded in. The tab is new and the
 * client's worry was precisely that it would be missed; a loop would be the
 * opposite mistake on a site selling to people who dislike being hurried.
 * A module constant so a re-render cannot replay it.
 */
const GLINT = { scale: [1, 1.35, 1], rotate: [0, 15, 0] };

export function HeroEngine({ vip }: { vip: VipGlance }) {
  const { t } = useLocale();
  const reduce = useReducedMotion();
  const id = useId();
  const [face, setFace] = useState<Face>("projects");
  const tabs = useRef<Partial<Record<Face, HTMLButtonElement | null>>>({});

  // Arrows, Home and End move between tabs, as the WAI-ARIA tabs pattern
  // expects; only the selected tab is in the Tab order.
  const onKeyDown = (event: React.KeyboardEvent) => {
    const at = FACES.indexOf(face);
    const target: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: FACES.length - 1,
    };
    const index = target[event.key];
    if (index === undefined) return;
    const next = FACES[(index + FACES.length) % FACES.length];
    event.preventDefault();
    setFace(next);
    tabs.current[next]?.focus();
  };

  const labels: Record<Face, string> = {
    projects: t(dict.nav.projects),
    vip: t(dict.nav.vip),
    tour: t(dict.nav.tour),
  };
  const icons = { projects: LayoutGrid, tour: Plane } as const;

  return (
    <div className="rounded-2xl border border-white/20 bg-plate/45 p-1.5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
      <div
        role="tablist"
        aria-label={t(dict.hero.engineLabel)}
        onKeyDown={onKeyDown}
        // Three equal columns on a phone, and no label may wrap there: the
        // side icons drop out below `sm` to make the room ("პროექტები" is
        // the widest), while VIP keeps its sparkle - it is three letters.
        className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.06] p-1 sm:inline-grid"
      >
        {FACES.map((key) => {
          const active = key === face;
          const accent = key === "vip";
          const Icon = key === "vip" ? null : icons[key];

          return (
            <button
              key={key}
              ref={(el) => {
                tabs.current[key] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${key}`}
              aria-selected={active}
              aria-controls={`${id}-panel-${key}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setFace(key)}
              className={cn(
                "relative inline-flex items-center justify-center rounded-lg px-2 py-2.5 text-[0.8rem] font-medium tracking-[0.04em] whitespace-nowrap transition-colors duration-300 sm:px-6",
                // VIP is drawn in the brand's light tint whether or not it is
                // selected: selection is the pill's job, and the colour is
                // what marks this tab as the offer rather than a filter. (The
                // tour wore it until VIP became its own product.)
                accent
                  ? "text-brand-200 hover:text-brand-100"
                  : active
                    ? "text-white"
                    : "text-white/70 hover:text-white",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`${id}-face`}
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-white/[0.12]"
                />
              )}
              <span className="relative inline-flex items-center gap-2">
                {Icon ? (
                  <Icon className="hidden size-3.5 shrink-0 sm:block" />
                ) : (
                  <motion.span
                    className="inline-flex"
                    animate={reduce ? undefined : GLINT}
                    transition={{
                      delay: 2.2,
                      duration: 0.9,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <Sparkles className="size-3.5 shrink-0" />
                  </motion.span>
                )}
                {labels[key]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-1.5 grid">
        <FacePanel id={id} face="projects" active={face === "projects"}>
          <SearchFields onDark submit="navigate" />
        </FacePanel>
        <FacePanel id={id} face="vip" active={face === "vip"}>
          <VipFace vip={vip} />
        </FacePanel>
        <FacePanel id={id} face="tour" active={face === "tour"}>
          <TourFace />
        </FacePanel>
      </div>
    </div>
  );
}

function FacePanel({
  id,
  face,
  active,
  children,
}: {
  id: string;
  face: Face;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${id}-panel-${face}`}
      aria-labelledby={`${id}-tab-${face}`}
      inert={!active}
      className={cn(
        "col-start-1 row-start-1 flex flex-col transition-[opacity,visibility] duration-300 motion-reduce:transition-none",
        active ? "visible opacity-100" : "invisible opacity-0",
      )}
    >
      {children}
    </div>
  );
}

/**
 * VIP in one glance, built exactly like the tour face beside it - a title,
 * three points, one button in Search's place - so it fits the height the
 * other faces already set and switching tabs never moves the hero.
 *
 * The first point is the collection itself, when it has anything in it: how
 * many projects and where, which is all the public page says about them
 * either. With no VIP project yet it gives its place to a third benefit
 * rather than announcing a zero.
 */
function VipFace({ vip }: { vip: VipGlance }) {
  const { t, locale } = useLocale();
  const places = vip.locations.map((location) => t(location)).filter(Boolean);
  const collection =
    vip.count > 0
      ? [
          {
            icon: Lock,
            label: [`${t(dict.vip.inCollection)}: ${vip.count}`, places.join(", ")]
              .filter(Boolean)
              .join(" · "),
          },
        ]
      : [];
  const points = [
    ...collection,
    ...vip.points.map((point) => ({ icon: Sparkles, label: t(point) })),
  ].slice(0, 3);

  return (
    <div className="flex flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6">
      <div className="px-4 pt-3 lg:min-w-0 lg:flex-1 lg:py-1">
        <p className="font-display text-[1.15rem] leading-snug text-white lg:truncate">
          {t(vip.title)}
        </p>
        {/* One row, clipped, on a desktop: a wrap there would make this face
            taller than the fields row and move the whole hero. */}
        <ul className="mt-4 flex flex-col gap-3 lg:mt-1.5 lg:flex-row lg:gap-x-6 lg:overflow-hidden">
          {points.map(({ icon: Icon, label }, index) => (
            <li
              key={label}
              className={cn(
                "flex items-start gap-2.5 text-[0.82rem] leading-snug text-white/75 lg:shrink-0",
                // Two points on a phone. Measured: the Georgian title takes a
                // third line there, and with three points this face was 6px
                // taller than the search face, so the hero moved on the tap.
                index === 2 && "hidden sm:flex",
              )}
            >
              <Icon className="mt-px size-3.5 shrink-0 text-brand-200" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <Link
        href={`/${locale}/vip`}
        className="group mt-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-400 px-7 py-3.5 text-[0.82rem] font-medium tracking-[0.05em] whitespace-nowrap text-plate transition-colors duration-300 hover:bg-brand-300 lg:mt-0 lg:ml-1.5"
      >
        {t(dict.hero.vipCta)}
        <ArrowRight className="size-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

/**
 * What the tour is, in the tour section's own words, and one way through.
 *
 * The three points are the section's step titles, not a summary written for
 * this card: a second description would drift from the page the button
 * opens. The button sits where Search sits on the other face (full width at
 * the bottom on a phone, at the right end of the row on a desktop) so the
 * hand finds the primary action in the same place on both.
 */
function TourFace() {
  const { t, locale } = useLocale();

  const points = [
    { icon: Handshake, label: t(dict.tour.step1Title) },
    { icon: MapPinned, label: t(dict.tour.step2Title) },
    { icon: Scale, label: t(dict.tour.step3Title) },
  ];

  return (
    <div className="flex flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6">
      {/* `lg:py-1` is measured, not chosen: it is what keeps this face inside
          the 58px of the fields row, so the card is no taller on a desktop
          than it was before it had a second face. */}
      <div className="px-4 pt-3 lg:flex-1 lg:py-1">
        <p className="font-display text-[1.15rem] leading-snug text-white">
          {t(dict.tour.title)}
        </p>
        <ul className="mt-4 flex flex-col gap-3 lg:mt-1.5 lg:flex-row lg:flex-wrap lg:gap-x-6 lg:gap-y-1.5">
          {points.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-start gap-2.5 text-[0.82rem] leading-snug text-white/75"
            >
              <Icon className="mt-px size-3.5 shrink-0 text-brand-200" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <Link
        href={`/${locale}/tour`}
        className="group mt-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-400 px-7 py-3.5 text-[0.82rem] font-medium tracking-[0.05em] text-plate transition-colors duration-300 hover:bg-brand-300 lg:mt-0 lg:ml-1.5"
      >
        {t(dict.hero.tourCta)}
        <ArrowRight className="size-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
