"use client";

import { Building2, MapPin, Search, Wallet } from "lucide-react";
import { Select } from "@/components/ui/select";
import { useFilters } from "./filter-context";
import { useLocale } from "./locale-context";
import { dict } from "@/lib/dictionary";
import type { Localized } from "@/lib/i18n";
import {
  cityOptions,
  priceOptions,
  statusOptions,
  type CityValue,
  type PriceValue,
  type StatusValue,
} from "@/lib/data";

export function SearchBar() {
  const { filters, setFilter } = useFilters();
  const { t } = useLocale();

  const goToResults = () => {
    document
      .getElementById("projects")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Resolve each option label once for the active language.
  const localize = <T extends string>(options: { value: T; label: Localized }[]) =>
    options.map((o) => ({ value: o.value, label: t(o.label) }));

  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/55 p-1.5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
      {/* Each field owns its own divider border — a separate divider element
          would claim a grid column and push the button onto a second row. */}
      <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:gap-0">
        <Select<CityValue>
          label={t(dict.search.city)}
          icon={<MapPin className="size-3.5" />}
          value={filters.city}
          options={localize(cityOptions)}
          onChange={(v) => setFilter("city", v)}
        />

        <Select<StatusValue>
          label={t(dict.search.status)}
          icon={<Building2 className="size-3.5" />}
          value={filters.status}
          options={localize(statusOptions)}
          onChange={(v) => setFilter("status", v)}
          className="border-t border-white/[0.07] sm:border-t-0 sm:border-l"
        />

        <Select<PriceValue>
          label={t(dict.search.budget)}
          icon={<Wallet className="size-3.5" />}
          value={filters.price}
          options={localize(priceOptions)}
          onChange={(v) => setFilter("price", v)}
          className="border-t border-white/[0.07] sm:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l"
        />

        <button
          type="button"
          onClick={goToResults}
          className="mt-1 inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-500 px-7 py-3.5 text-[0.82rem] font-medium tracking-[0.05em] text-cream ring-1 ring-white/10 ring-inset transition-colors duration-300 hover:bg-brand-400 sm:col-span-2 lg:col-span-1 lg:mt-0 lg:ml-1.5"
        >
          <Search className="size-3.5" />
          {t(dict.search.submit)}
        </button>
      </div>
    </div>
  );
}
