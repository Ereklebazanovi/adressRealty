"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CityValue, PriceValue, StatusValue } from "@/lib/data";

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
 * Shared between the hero search bar and the showcase grid, so a search in the
 * hero narrows the projects further down the page.
 */
export function FilterProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);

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
