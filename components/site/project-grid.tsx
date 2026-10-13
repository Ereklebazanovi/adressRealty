"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, SearchX } from "lucide-react";
import { priceOptions, type Project } from "@/lib/data";
import { locationKey } from "@/lib/locations";
import { dict, fill } from "@/lib/dictionary";
import { useFilters } from "./filter-context";
import { useLocale } from "./locale-context";
import { ProjectCard } from "./project-card";
import { matchesPriceBand } from "@/lib/project-prices";

/**
 * The showcase grid.
 *
 * Projects arrive as a prop rather than being imported. They are read from
 * Firestore on the server now, so this component cannot reach them itself —
 * and should not: the list belongs in the prerendered HTML, not fetched after
 * paint.
 */
export function ProjectGrid({ projects }: { projects: Project[] }) {
  const { filters, reset, isFiltered } = useFilters();
  const { t } = useLocale();

  const visible = useMemo(() => {
    const band =
      priceOptions.find((o) => o.value === filters.price) ?? priceOptions[0];

    return projects.filter(
      (project) =>
        // Compared on the derived key rather than on the name, so a project
        // written "Batumi" and one written "ბათუმი" answer the same filter.
        (filters.location === "all" ||
          locationKey(project.location) === filters.location) &&
        (filters.status === "all" || project.status === filters.status) &&
        matchesPriceBand(project, band),
    );
  }, [filters, projects]);

  return (
    <>
      <div className="mt-12 flex items-center justify-between gap-4 border-b border-rule pb-5">
        <p className="text-[0.8rem] text-petrol/70">
          {fill(t(dict.projects.found), {
            n: visible.length,
            total: projects.length,
          })}
        </p>

        {isFiltered && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex shrink-0 items-center gap-2 text-[0.78rem] text-petrol/70 transition-colors hover:text-brand-600"
          >
            <RotateCcw className="size-3.5" />
            {t(dict.projects.clearFilter)}
          </button>
        )}
      </div>

      {visible.length > 0 ? (
        <motion.div
          layout
          className="mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-3"
        >
          <AnimatePresence mode="popLayout">
            {visible.map((project, index) => (
              <motion.div
                key={project.slug}
                layout
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{
                  duration: 0.55,
                  delay: Math.min(index, 3) * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {/* The first row is what the catalogue opens on. */}
                <ProjectCard project={project} eager={index < 3} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-rule px-6 py-20 text-center">
          <SearchX className="size-7 text-petrol/55" />
          <p className="mt-5 font-display text-xl text-petrol/90">
            {/* Nothing published at all is a different sentence from nothing
                matching the filters — and offering to clear filters that are
                not set is an offer to do nothing. */}
            {projects.length === 0
              ? t(dict.projects.portfolioEmptyTitle)
              : t(dict.projects.emptyTitle)}
          </p>
          <p className="mt-2.5 max-w-sm text-[0.85rem] leading-relaxed text-petrol/70">
            {t(dict.projects.emptyBody)}
          </p>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={reset}
              className="mt-7 inline-flex items-center gap-2 rounded-xl border border-rule px-5 py-3 text-[0.82rem] text-petrol/85 transition-colors hover:border-petrol/30 hover:text-petrol"
            >
              <RotateCcw className="size-3.5" />
              {t(dict.projects.showAll)}
            </button>
          )}
        </div>
      )}
    </>
  );
}
