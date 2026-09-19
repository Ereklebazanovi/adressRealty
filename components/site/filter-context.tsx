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
  priceOptions,
  statusOptions,
  type PriceValue,
  type StatusValue,
} from "@/lib/data";
import type { LocationOption } from "@/lib/locations";

export type Filters = {
  /**
   * A location key, or "all".
   *
   * An open string rather than a union, because the set of locations is the
   * portfolio's to decide — see `lib/locations.ts`. What keeps it from being
   * "any string the URL says" is the validation in `filtersFromQuery`, which
   * is handed the keys the projects on the page actually have.
   */
  location: string;
  status: StatusValue;
  price: PriceValue;
};

export const emptyFilters: Filters = {
  location: "all",
  status: "all",
  price: "all",
};

type FilterContextValue = {
  filters: Filters;
  /** The location dropdown's rows, built from the projects on the page. */
  locations: LocationOption[];
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  reset: () => void;
  isFiltered: boolean;
};

const FilterContext = createContext<FilterContextValue | null>(null);

/**
 * Read a query string into filters, keeping only values the site defines.
 *
 * `/ka/projects?location=batumi&status=construction` is a legitimate landing
 * page — it is what the hero's search button produces and what a Meta ad can
 * point at — so the parameters are untrusted input from a URL somebody may
 * have edited or a campaign may have built wrong. Anything unrecognised falls
 * back to "all" rather than filtering the catalogue down to nothing.
 *
 * `locationKeys` is what the location is checked against, and it comes from
 * the projects being rendered rather than from a list in the code. A campaign
 * pointed at a location the portfolio no longer holds therefore opens the
 * full catalogue instead of an empty one.
 */
export function filtersFromQuery(
  params: URLSearchParams | null | undefined,
  locationKeys: readonly string[] = [],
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

  /*
   * `city` is read as a fallback for `location`.
   *
   * The parameter was renamed when locations stopped being a two-member
   * union, and links built before that are in circulation: in the office's
   * WhatsApp history, and in any campaign already pointed at the catalogue.
   * The old values happen to be exactly the keys the new ones derive to —
   * `?city=batumi` and `?location=batumi` name the same place — so honouring
   * the old spelling costs one line and keeps those links landing filtered.
   */
  const locationParam = params?.get("location") ?? params?.get("city");
  const location = locationKeys.includes(locationParam ?? "")
    ? (locationParam as string)
    : emptyFilters.location;

  return {
    location,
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
 *
 * `locations` is the other half of the same idea and the reason this provider
 * takes data at all. The search bar cannot derive its own options — on the
 * home page it sits on the hero, above a grid it does not own — so the page,
 * which has already read the portfolio on the server, hands them down.
 */
export function FilterProvider({
  children,
  initial,
  locations = [],
}: {
  children: ReactNode;
  initial?: Filters;
  locations?: LocationOption[];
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
      locations,
      setFilter,
      reset,
      isFiltered:
        filters.location !== "all" ||
        filters.status !== "all" ||
        filters.price !== "all",
    }),
    [filters, locations, setFilter, reset],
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
