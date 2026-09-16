"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, SearchX } from "lucide-react";
import { priceOptions, projects } from "@/lib/data";
import { useFilters } from "./filter-context";
import { ProjectCard } from "./project-card";

export function ProjectGrid() {
  const { filters, reset, isFiltered } = useFilters();

  const visible = useMemo(() => {
    const band =
      priceOptions.find((o) => o.value === filters.price) ?? priceOptions[0];

    return projects.filter(
      (project) =>
        (filters.city === "all" || project.city === filters.city) &&
        (filters.status === "all" || project.status === filters.status) &&
        project.priceUsd >= band.min &&
        project.priceUsd < band.max,
    );
  }, [filters]);

  return (
    <>
      <div className="mt-12 flex items-center justify-between gap-4 border-b border-white/8 pb-5">
        <p className="text-[0.8rem] text-white/45">
          ნაპოვნია{" "}
          <span className="text-white/85">{visible.length}</span>{" "}
          {visible.length === 1 ? "პროექტი" : "პროექტი"} {projects.length}-დან
        </p>

        {isFiltered && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 text-[0.78rem] text-white/50 transition-colors hover:text-brand-200"
          >
            <RotateCcw className="size-3.5" />
            ფილტრის გასუფთავება
          </button>
        )}
      </div>

      {visible.length > 0 ? (
        <motion.div
          layout
          className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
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
                  delay: index * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <ProjectCard project={project} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-white/12 px-6 py-20 text-center">
          <SearchX className="size-7 text-white/25" />
          <p className="mt-5 font-display text-xl text-white/85">
            ამ პარამეტრებით პროექტი ვერ მოიძებნა
          </p>
          <p className="mt-2.5 max-w-sm text-[0.85rem] leading-relaxed text-white/45">
            პორტფელის დიდი ნაწილი დახურულია და საიტზე არ ქვეყნდება. მოგვწერეთ და
            თქვენს ბიუჯეტზე მორგებულ ვარიანტებს გამოგიგზავნით.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-7 inline-flex items-center gap-2 rounded-xl border border-white/12 px-5 py-3 text-[0.82rem] text-white/80 transition-colors hover:border-white/25 hover:text-white"
          >
            <RotateCcw className="size-3.5" />
            ყველა პროექტის ჩვენება
          </button>
        </div>
      )}
    </>
  );
}
