"use client";

import { Building2, MapPin, Search, Wallet } from "lucide-react";
import { Select } from "@/components/ui/select";
import { useFilters } from "./filter-context";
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

  const goToResults = () => {
    document
      .getElementById("projects")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="rounded-2xl border border-white/12 bg-ink-900/55 p-2 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
      {/* Each field owns its own divider border — a separate divider element
          would claim a grid column and push the button onto a second row. */}
      <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:gap-0">
        <Select<CityValue>
          label="ქალაქი"
          icon={<MapPin className="size-4" />}
          value={filters.city}
          options={cityOptions}
          onChange={(v) => setFilter("city", v)}
        />

        <Select<StatusValue>
          label="სტატუსი"
          icon={<Building2 className="size-4" />}
          value={filters.status}
          options={statusOptions}
          onChange={(v) => setFilter("status", v)}
          className="border-t border-white/8 sm:border-t-0 sm:border-l"
        />

        <Select<PriceValue>
          label="ბიუჯეტი"
          icon={<Wallet className="size-4" />}
          value={filters.price}
          options={priceOptions}
          onChange={(v) => setFilter("price", v)}
          className="border-t border-white/8 sm:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l"
        />

        <button
          type="button"
          onClick={goToResults}
          className="mt-1 inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-500 px-8 py-4 text-[0.85rem] font-medium tracking-wide text-cream transition-all duration-300 hover:bg-brand-400 hover:shadow-[0_14px_40px_-10px_rgba(193,94,54,0.75)] sm:col-span-2 lg:col-span-1 lg:mt-0 lg:ml-2"
        >
          <Search className="size-4" />
          ძიება
        </button>
      </div>
    </div>
  );
}
