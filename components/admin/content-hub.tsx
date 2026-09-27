"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HUB_PAGES } from "./admin-shell";

/** One row per site-content screen, built from the nav itself so it never drifts. */
export function ContentHub() {
  return (
    <ul className="flex flex-col divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-surface">
      {HUB_PAGES.map((page) => {
        const Icon = page.icon;
        return (
          <li key={page.href}>
            <Link
              href={page.href}
              className="flex items-center gap-3 px-4 py-3.5 text-[0.88rem] text-petrol transition-colors hover:bg-petrol/5"
            >
              <Icon className="size-4 text-brand-700" />
              <span className="flex-1">{page.label}</span>
              <ChevronRight className="size-4 text-petrol/70" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
