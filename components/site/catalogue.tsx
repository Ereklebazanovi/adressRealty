"use client";

import { useSearchParams } from "next/navigation";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { dict } from "@/lib/dictionary";
import type { Project } from "@/lib/data";
import {
  FilterProvider,
  emptyFilters,
  filtersFromQuery,
  type Filters,
} from "./filter-context";
import { useLocale } from "./locale-context";
import { ProjectGrid } from "./project-grid";
import { SearchBar } from "./search-bar";

/**
 * The whole portfolio, filterable, at its own URL.
 *
 * `initial` is the only reason this is split from `CatalogueFromQuery` below.
 * A statically prerendered route may call `useSearchParams` only inside a
 * Suspense boundary, and the boundary's *fallback* is rendered during the
 * prerender — so the fallback cannot call it either. Two components: this one
 * takes filters as a value and prerenders cleanly, the other reads them from
 * the URL and is what hydrates.
 */
export function Catalogue({
  projects,
  initial = emptyFilters,
}: {
  projects: Project[];
  initial?: Filters;
}) {
  const { t } = useLocale();

  return (
    <FilterProvider initial={initial}>
      <section
        id="catalogue"
        className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-6 lg:py-20"
      >
        <SectionHeading
          eyebrow={t(dict.projects.eyebrow)}
          title={t(dict.projects.catalogueTitle)}
          description={t(dict.projects.catalogueDescription)}
        />

        <Reveal className="mt-12">
          <SearchBar />
        </Reveal>

        <ProjectGrid projects={projects} />
      </section>
    </FilterProvider>
  );
}

/**
 * The catalogue, opened at whatever the query string asks for.
 *
 * `/ka/projects?city=batumi&status=construction` is what the hero's search
 * button produces and what a Meta campaign can point at, so the page has to
 * come up already narrowed.
 *
 * The filters seed state and are not written back as the visitor changes them.
 * A dropdown is not a navigation, and three of them rewriting the URL would put
 * a history entry behind every click — the back button should leave the
 * catalogue, not walk backwards through a form.
 */
export function CatalogueFromQuery({ projects }: { projects: Project[] }) {
  const params = useSearchParams();

  return <Catalogue projects={projects} initial={filtersFromQuery(params)} />;
}
