"use client";

import { useRouter } from "next/navigation";
import { Building2, MapPin, Search, Wallet } from "lucide-react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { queryFromFilters, useFilters } from "./filter-context";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import type { Localized } from "@/lib/i18n";
import {
  anyLocationOption,
  priceOptions,
  statusOptions,
  type PriceValue,
  type StatusValue,
} from "@/lib/data";

/**
 * The three-field search, on the hero and at the top of the catalogue.
 *
 * `submit` is what differs between the two places it appears, and it is the
 * whole reason this prop exists. On the hero the results live on another route
 * now, so the button is a navigation: it carries the three selections into
 * `/[locale]/projects?…`, which means the filtered catalogue has a URL a
 * visitor can share and a campaign can target. On the catalogue itself the
 * dropdowns have already filtered the grid below, so the button only has to
 * take the reader to it.
 *
 * The location list is not in this file and never was meant to be: it comes
 * off the projects the page is showing, through the filter context. Two
 * statuses and three budget bands are the site's own decisions; where the
 * agency sells is the portfolio's.
 *
 * The card and the fields are two exports because the hero no longer shows
 * this card. It shows `HeroEngine`, whose card has a second face (the VIP
 * tour) and so has to own its own chrome; it puts `SearchFields` inside it.
 * The catalogue is the only caller of the card now, which is why the card
 * has no dark variant left - the fields still do.
 */
export function SearchBar({
  submit = "filter",
}: {
  submit?: "navigate" | "filter";
}) {
  return (
    <div className="rounded-2xl border border-rule bg-surface/85 p-1.5 shadow-[0_20px_44px_-26px_rgba(40,28,18,0.25)] backdrop-blur-2xl">
      <SearchFields submit={submit} />
    </div>
  );
}

export function SearchFields({
  onDark = false,
  submit = "filter",
}: {
  onDark?: boolean;
  submit?: "navigate" | "filter";
}) {
  const { filters, locations, setFilter } = useFilters();
  const { t, locale } = useLocale();
  const router = useRouter();

  const onSubmit = () => {
    if (submit === "navigate") {
      router.push(`/${locale}/projects${queryFromFilters(filters)}`);
      return;
    }
    document
      .getElementById("catalogue")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Resolve each option label once for the active language.
  const localize = <T extends string>(options: { value: T; label: Localized }[]) =>
    options.map((o) => ({ value: o.value, label: t(o.label) }));

  return (
    <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:gap-0">
      {/* Each field owns its own divider border — a separate divider element
          would claim a grid column and push the button onto a second row. */}
      <Select<string>
        label={t(dict.search.location)}
        icon={<MapPin className="size-3.5" />}
        value={filters.location}
        options={localize([anyLocationOption, ...locations])}
        onChange={(v) => setFilter("location", v)}
        onDark={onDark}
      />

      <Select<StatusValue>
        label={t(dict.search.status)}
        icon={<Building2 className="size-3.5" />}
        value={filters.status}
        options={localize(statusOptions)}
        onChange={(v) => setFilter("status", v)}
        onDark={onDark}
        className={cn(
          "border-t sm:border-t-0 sm:border-l",
          onDark ? "border-white/15" : "border-rule",
        )}
      />

      <Select<PriceValue>
        label={t(dict.search.budget)}
        icon={<Wallet className="size-3.5" />}
        value={filters.price}
        options={localize(priceOptions)}
        onChange={(v) => setFilter("price", v)}
        onDark={onDark}
        className={cn(
          "border-t sm:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l",
          onDark ? "border-white/15" : "border-rule",
        )}
      />

      <button
        type="button"
        onClick={onSubmit}
        className={cn(
          "mt-1 inline-flex items-center justify-center gap-2.5 rounded-xl px-7 py-3.5 text-[0.82rem] font-medium tracking-[0.05em] transition-colors duration-300 sm:col-span-2 lg:col-span-1 lg:mt-0 lg:ml-1.5",
          onDark
            ? "bg-brand-400 text-plate hover:bg-brand-300"
            : "bg-brand-600 text-on-brand hover:bg-brand-700",
        )}
      >
        <Search className="size-3.5" />
        {t(dict.search.submit)}
      </button>
    </div>
  );
}
