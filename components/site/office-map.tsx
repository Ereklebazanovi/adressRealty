"use client";

import { ExternalLink, MapPin } from "lucide-react";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";

/**
 * Where the agency is.
 *
 * ## Why not `components/project/location-map.tsx`
 *
 * That one takes a `Project` and pins a building. This one has no building and
 * no street address to pin: the agency publishes a city, which is all the
 * footer has ever claimed, and meetings are arranged per appointment. Passing a
 * fake project through the other component to reuse its iframe would have been
 * the worse kind of reuse.
 *
 * ## Why a keyless embed
 *
 * The same reason the project map gives: `google.com/maps?…&output=embed` needs
 * no API key, no billing account and no script on the page, where the Maps
 * JavaScript API would need all three to draw one view of a city.
 *
 * ## Why the query is English
 *
 * It is a geocoder query, not copy. Five translations would be five different
 * searches, and for a city with exonyms in four of this site's languages
 * (Tiflis, Тбилиси) that is five chances to land somewhere else.
 */
const QUERY = "Tbilisi, Georgia";

export function OfficeMap() {
  const { t } = useLocale();

  const embed = `https://www.google.com/maps?q=${encodeURIComponent(QUERY)}&z=12&output=embed`;
  const open = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(QUERY)}`;

  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-rule bg-surface-2">
        <iframe
          src={embed}
          title={t(dict.contact.officeHeading)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="block h-[280px] w-full border-0 sm:h-[340px]"
        />
      </div>

      <p className="mt-5 flex items-start gap-2.5 text-[0.82rem] leading-relaxed text-petrol/70">
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        <span>
          {t(dict.footer.location)}
          {". "}
          {t(dict.contact.officeNote)}
        </span>
      </p>

      <a
        href={open}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-2 text-[0.82rem] text-brand-700 transition-colors hover:text-brand-600"
      >
        {t(dict.detail.mapOpen)}
        <ExternalLink className="size-3.5 shrink-0" />
      </a>
    </div>
  );
}
