"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { dict } from "@/lib/dictionary";
import type { Project } from "@/lib/data";
import { locationOptionsOf } from "@/lib/locations";
import { FilterProvider, filtersFromQuery } from "./filter-context";
import { useLocale } from "./locale-context";
import { ProjectGrid } from "./project-grid";
import { SearchBar } from "./search-bar";

/**
 * The whole portfolio, filterable, at its own URL.
 *
 * `params` is the only reason this is split from `CatalogueFromQuery` below.
 * A statically prerendered route may call `useSearchParams` only inside a
 * Suspense boundary, and the boundary's *fallback* is rendered during the
 * prerender — so the fallback cannot call it either. Two components: this one
 * takes the query as a value and prerenders cleanly, the other reads it from
 * the URL and is what hydrates.
 *
 * It takes the raw parameters rather than parsed filters because the two
 * cannot be separated any more: which locations are valid is a fact about
 * these projects, so the list has to be built here before the query can be
 * read against it.
 */
export function Catalogue({
  projects,
  params,
}: {
  projects: Project[];
  params?: URLSearchParams | null;
}) {
  const { t } = useLocale();

  const locations = useMemo(() => locationOptionsOf(projects), [projects]);
  const initial = useMemo(
    () => filtersFromQuery(params, locations.map((option) => option.value)),
    [params, locations],
  );

  return (
    <FilterProvider initial={initial} locations={locations}>
      <Section id="catalogue">
        <SectionHeading
          eyebrow={t(dict.projects.eyebrow)}
          title={t(dict.projects.catalogueTitle)}
          description={t(dict.projects.catalogueDescription)}
          // The catalogue is only ever the /projects page, and this its title.
          as="h1"
        />

        <Reveal className="mt-10">
          <SearchBar />
        </Reveal>

        <ProjectGrid projects={projects} />
      </Section>
    </FilterProvider>
  );
}

/**
 * The catalogue, opened at whatever the query string asks for.
 *
 * `/ka/projects?location=batumi&status=construction` is what the hero's
 * search button produces and what a Meta campaign can point at, so the page
 * has to come up already narrowed.
 *
 * The filters seed state and are not written back as the visitor changes them.
 * A dropdown is not a navigation, and three of them rewriting the URL would put
 * a history entry behind every click — the back button should leave the
 * catalogue, not walk backwards through a form.
 */
export function CatalogueFromQuery({ projects }: { projects: Project[] }) {
  const params = useSearchParams();

  return <Catalogue projects={projects} params={params} />;
}
