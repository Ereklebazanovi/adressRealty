"use client";

import { SectionHeading } from "@/components/ui/section-heading";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";
import { ProjectGrid } from "./project-grid";

export function FeaturedProjects() {
  const { t } = useLocale();

  return (
    <section
      id="projects"
      className="relative mx-auto w-full max-w-7xl px-5 py-24 sm:px-6 lg:py-32"
    >
      <SectionHeading
        eyebrow={t(dict.projects.eyebrow)}
        title={t(dict.projects.title)}
        description={t(dict.projects.description)}
      />

      <ProjectGrid />
    </section>
  );
}
