"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { dict } from "@/lib/dictionary";
import type { Project } from "@/lib/data";
import { useLocale } from "./locale-context";
import { ProjectCard } from "./project-card";

/** How many projects the home page shows before sending you to the catalogue. */
const SHOWCASE = 6;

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
 * fixed selection of the first six in display order — the order a broker sets
 * in the panel, which is what that field is for. No filter chrome, no result
 * count, no empty state: none of them can occur in a list that never changes.
 */
export function FeaturedProjects({ projects }: { projects: Project[] }) {
  const { t, locale } = useLocale();

  const shown = projects.slice(0, SHOWCASE);
  const more = projects.length > shown.length;

  return (
    <section
      id="showcase"
      className="relative mx-auto w-full max-w-7xl px-5 py-24 sm:px-6 lg:py-32"
    >
      <SectionHeading
        eyebrow={t(dict.projects.eyebrow)}
        title={t(dict.projects.title)}
        description={t(dict.projects.description)}
      />

      <div className="mt-14 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((project, index) => (
          <motion.div
            key={project.slug}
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
       */}
      <div className="mt-16 flex justify-center">
        <Link
          href={`/${locale}/projects`}
          className="group inline-flex items-center gap-3 rounded-xl border border-rule px-7 py-4 text-[0.85rem] tracking-[0.03em] text-petrol transition-colors duration-300 hover:border-petrol/35 hover:bg-petrol/[0.04]"
        >
          {t(dict.projects.showAll)}
          {/* The bare count rather than `dict.projects.found`: that string says
              "found", which is the answer to a search nobody ran. A numeral
              needs no translation and reads the same in five languages. */}
          {more && (
            <span className="text-[0.78rem] tabular-nums text-petrol/55">
              {projects.length}
            </span>
          )}
          <ArrowUpRight className="size-4 shrink-0 text-brand-600 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </section>
  );
}
