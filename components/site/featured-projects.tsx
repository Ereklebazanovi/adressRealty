"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section } from "@/components/ui/section";
import { dict } from "@/lib/dictionary";
import type { Project } from "@/lib/data";
import type { HomeSection } from "@/lib/pages";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";
import { ProjectCard } from "./project-card";

/**
 * How many projects the home page shows before sending you to the catalogue.
 *
 * Three, one row on a desktop. It was six, and on a phone six full cards
 * were most of an 18-screen home page (measured 2026-09-25) - a second
 * catalogue in the middle of the pitch, with the real one a link away. The
 * home page's job is to show the standard, not the stock.
 */
const SHOWCASE = 3;

/**
 * The home page's selection, and the way through to the whole portfolio.
 *
 * ## Why this is not the catalogue any more
 *
 * It used to be: every project, with the hero's filters narrowing it in place.
 * That made the home page and the catalogue the same list at two URLs, which
 * is a duplicate-content problem for a site with five language versions of
 * each, and it left the filtered view with no address to send anybody to.
 *
 * So the filtering moved to `/[locale]/projects`, and what stays here is a
 * fixed selection of the first three in display order — the order a broker sets
 * in the panel, which is what that field is for. No filter chrome, no result
 * count, no empty state: none of them can occur in a list that never changes.
 */
export function FeaturedProjects({
  projects,
  copy,
}: {
  projects: Project[];
  /** The heading is the office's (`lib/pages.ts`); the cards are the portfolio. */
  copy: HomeSection<"showcase">;
}) {
  const { t, locale } = useLocale();

  const shown = projects.slice(0, SHOWCASE);
  const more = projects.length > shown.length;

  return (
    <Section id="showcase" className="relative">
      <SectionHeading
        eyebrow={t(copy.showcaseEyebrow)}
        title={t(copy.showcaseTitle)}
        description={t(copy.showcaseLead)}
      />

      {/*
       * Nothing published yet. Reachable for real: the portfolio is read from
       * Firestore, and an agency setting the panel up for the first time has
       * an empty collection until it writes its first project.
       *
       * A plate rather than a bare heading over empty space, and it keeps the
       * offer that the filtered empty state makes — most of the portfolio is
       * off-market anyway, so "write to us" is the honest next step rather
       * than a consolation.
       */}
      {shown.length === 0 && (
        <div className="mt-12 flex flex-col items-center rounded-2xl border border-dashed border-rule px-6 py-16 text-center">
          <p className="font-display text-xl text-petrol/90">
            {t(dict.projects.portfolioEmptyTitle)}
          </p>
          <p className="mt-2.5 max-w-sm text-[0.85rem] leading-relaxed text-petrol/70">
            {t(dict.projects.emptyBody)}
          </p>
        </div>
      )}

      <div
        className={cn(
          "mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-3",
          shown.length === 0 && "hidden",
        )}
      >
        {shown.map((project, index) => (
          <motion.div
            key={project.slug}
            // Two columns on a tablet would leave the third card alone on
            // its own row; there the catalogue link below does its job.
            className={index === 2 ? "sm:max-lg:hidden" : undefined}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{
              duration: 0.55,
              // Staggered by column, not by index: the seventh card down the
              // page should not wait half a second after it is already visible.
              delay: (index % 3) * 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <ProjectCard project={project} />
          </motion.div>
        ))}
      </div>

      {/*
       * Always rendered, because it is the way to the catalogue and not a
       * hint that more exists. The portfolio currently holds exactly six
       * projects, so a `projects.length > shown.length` guard hid the only
       * link from the home page to `/[locale]/projects` — and the page it
       * leads to is where the filters are, which is worth reaching whether or
       * not there is a seventh building.
       *
       * The count is the part that would look silly when the two coincide, so
       * that is what the guard is for now.
       *
       * The one case it is not rendered in is an empty portfolio: "show all
       * projects" leading to a page that says there are none is a worse
       * answer than the plate above already gave.
       */}
      <div className={cn("mt-12 flex justify-center", shown.length === 0 && "hidden")}>
        <Link
          href={`/${locale}/projects`}
          className="group inline-flex items-center gap-3 rounded-xl border border-rule px-7 py-4 text-[0.85rem] tracking-[0.03em] text-petrol transition-colors duration-300 hover:border-petrol/35 hover:bg-petrol/[0.04]"
        >
          {t(dict.projects.showAll)}
          {/* The bare count rather than `dict.projects.found`: that string says
              "found", which is the answer to a search nobody ran. A numeral
              needs no translation and reads the same in five languages. */}
          {more && (
            <span className="text-[0.78rem] tabular-nums text-petrol/70">
              {projects.length}
            </span>
          )}
          <ArrowUpRight className="size-4 shrink-0 text-brand-600 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </Section>
  );
}
