"use client";

import { ExternalLink, MapPin } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { pick } from "@/lib/i18n";
import type { Project } from "@/lib/data";

/**
 * Where the building is.
 *
 * ## Why an embed and not the Maps JavaScript API
 *
 * `google.com/maps?...&output=embed` needs no API key, no billing account and
 * no script on the page. The Maps JavaScript API would need all three, and
 * would put a metered dependency on the client's card in exchange for a pin
 * on a static view. When the agency wants drawn catchment areas or a cluster
 * of nearby projects, that is the moment to pay for it — not before.
 *
 * ## Where the query comes from
 *
 * `project.mapQuery` when a broker has set one: coordinates, a street address
 * or a Plus Code, whatever they pasted out of Google Maps. When it is empty —
 * which is how every project starts — the district and the location stand in,
 * and the caption says so rather than letting an approximate pin read as the
 * door.
 *
 * The fallback is built from the **English** names deliberately. It is a
 * geocoder query, not copy: five languages would mean five different searches
 * and, for a place with no established exonym, five different pins. `pick`
 * walks the fallback chain, so a location written only in Azerbaijani still
 * produces a query rather than a bare ", Georgia".
 */
export function LocationMap({ project }: { project: Project }) {
  const { t, locale } = useLocale();

  const location = t(project.location);
  const pin = project.mapQuery?.trim() ?? "";
  const pinned = pin.length > 0;
  const query =
    pin ||
    `${pick(project.district, "en")}, ${pick(project.location, "en")}, Georgia`;

  const encoded = encodeURIComponent(query);
  // `hl` localizes the map's own labels; `z` keeps a district-level fallback
  // from opening at street level and implying a precision it does not have.
  const embed = `https://www.google.com/maps?q=${encoded}&hl=${locale}&z=${pinned ? 16 : 14}&output=embed`;
  const external = `https://www.google.com/maps/search/?api=1&query=${encoded}`;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="flex items-center gap-2 text-[0.95rem] text-petrol/85">
          <MapPin className="size-4 shrink-0 text-brand-600" />
          {location} · {t(project.district)}
        </p>

        <a
          href={external}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[0.8rem] text-petrol/70 transition-colors hover:text-brand-700"
        >
          {t(dict.detail.mapOpen)}
          <ExternalLink className="size-3.5" />
        </a>
      </div>

      {/*
       * The frame is ours; the tiles are Google's and cannot be themed. In
       * the dark build a full-white plate would be the brightest thing on the
       * page by a wide margin, so it is knocked back just enough to sit in
       * the spread — not inverted, which makes a road map look like a
       * negative and reads as a trick.
       */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-rule bg-surface-2">
        <iframe
          src={embed}
          title={`${project.name} - ${location}`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="block h-[20rem] w-full border-0 sm:h-[26rem] dark:brightness-[0.82] dark:contrast-[1.08] dark:saturate-[0.9]"
        />
      </div>

      {!pinned && (
        // Said out loud rather than quietly implied. A pin on the wrong block
        // of a $200,000 purchase is worse than an admitted approximation.
        <p className="mt-4 text-[0.78rem] leading-relaxed text-petrol/60">
          {t(dict.detail.mapApproximate)}
        </p>
      )}
    </div>
  );
}
