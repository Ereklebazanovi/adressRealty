"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  cityOptions,
  priceOptions,
  statusOptions,
  type CityValue,
  type PriceValue,
  type StatusValue,
} from "@/lib/data";

export type Filters = {
  city: CityValue;
  status: StatusValue;
  price: PriceValue;
};

export const emptyFilters: Filters = {
  city: "all",
  status: "all",
  price: "all",
};

type FilterContextValue = {
  filters: Filters;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  reset: () => void;
  isFiltered: boolean;
};

const FilterContext = createContext<FilterContextValue | null>(null);

/**
 * Read a query string into filters, keeping only values the site defines.
 *
 * `/ka/projects?city=batumi&status=construction` is a legitimate landing page
 * — it is what the hero's search button produces and what a Meta ad can point
 * at — so the parameters are untrusted input from a URL somebody may have
 * edited or a campaign may have built wrong. Anything unrecognised falls back
 * to "all" rather than filtering the catalogue down to nothing.
 */
export function filtersFromQuery(
  params: URLSearchParams | null | undefined,
): Filters {
  const read = <K extends keyof Filters>(
    key: K,
    allowed: readonly Filters[K][],
  ): Filters[K] => {
    const value = params?.get(key);
    return allowed.includes(value as Filters[K])
      ? (value as Filters[K])
      : emptyFilters[key];
  };

  return {
    city: read("city", cityOptions.map((o) => o.value)),
    status: read("status", statusOptions.map((o) => o.value)),
    price: read("price", priceOptions.map((o) => o.value)),
  };
}

/** The inverse: the filters that are not "all", as a query string. */
export function queryFromFilters(filters: Filters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== "all") params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Shared between the search bar and the grid beside it.
 *
 * `initial` is how the catalogue route restores a filtered URL. It seeds state
 * once rather than syncing continuously: the URL is a starting point somebody
 * arrived at or shared, and rewriting it on every dropdown change would put a
 * history entry behind every click of a three-field form.
 */
export function FilterProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial?: Filters;
}) {
  const [filters, setFilters] = useState<Filters>(initial ?? emptyFilters);

  const setFilter = useCallback(
    <K extends keyof Filters>(key: K, value: Filters[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const reset = useCallback(() => setFilters(emptyFilters), []);

  const value = useMemo<FilterContextValue>(
    () => ({
      filters,
      setFilter,
      reset,
      isFiltered:
        filters.city !== "all" ||
        filters.status !== "all" ||
        filters.price !== "all",
    }),
    [filters, setFilter, reset],
  );

  return (
    <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
  );
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useFilters must be used inside <FilterProvider>");
  return ctx;
}
