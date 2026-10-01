"use client";

import { ArrowUpRight, CarFront } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { useSettings } from "@/components/site/settings-context";
import { dict, fill } from "@/lib/dictionary";
import { leadProjectOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import type { Parking, Project } from "@/lib/data";

/**
 * The project's parking: how many spaces, how large, what one costs, and a
 * WhatsApp button that asks about it.
 *
 * Which spaces are still free is the question the button hands to a broker,
 * because nobody reports parking sales to the office - see `Parking`. The
 * lead reuses the board's `availability` placement, with parking as the unit:
 * a new placement is a rules change to publish for what is the same story, a
 * visitor asking about one thing in this building.
 */
export function ProjectParking({ project, parking }: { project: Project; parking: Parking }) {
  const { t, locale } = useLocale();
  const { wa, gel } = useSettings();
  const captureLead = useLeadCapture();

  const message = fill(t(dict.detail.parkingEnquiry), { project: project.name });
  const facts: [string, string, string?][] = [];
  if (parking.spaces) facts.push([t(dict.detail.parkingSpaces), String(parking.spaces)]);
  if (parking.areaSqm) facts.push([t(dict.detail.parkingArea), `${parking.areaSqm} m²`]);
  facts.push([
    t(dict.detail.parkingPrice),
    parking.priceUsd ? `$${formatAmount(parking.priceUsd)}` : t(dict.availability.onRequest),
    parking.priceUsd ? `≈ ₾${formatAmount(gel(parking.priceUsd))}` : undefined,
  ]);

  return (
    <div className="flex flex-col gap-8 rounded-2xl border border-rule bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex items-start gap-5">
        {/* Not on a phone: beside three facts it squeezed "ერთი ადგილის
            ფართი" into a column one word wide. */}
        <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-brand-600 sm:inline-flex">
          <CarFront className="size-5" />
        </span>
        <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:w-auto sm:gap-x-12">
          {facts.map(([label, value, note]) => (
            <div key={label}>
              <dt className="eyebrow text-petrol/70">{label}</dt>
              <dd className="mt-2 font-display text-lg text-petrol tabular-nums sm:text-xl">{value}</dd>
              {note && <dd className="mt-1 text-[0.8rem] text-petrol/70">{note}</dd>}
            </div>
          ))}
        </dl>
      </div>

      <a
        href={wa(message)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          captureLead({
            channel: "whatsapp",
            placement: "availability",
            project: leadProjectOf(project, locale),
            unit: {
              name: t(dict.detail.parkingHeading),
              areaSqm: parking.areaSqm,
              priceFromUsd: parking.priceUsd,
            },
            message,
          })
        }
        className="group inline-flex shrink-0 items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-5 py-3.5 text-[0.82rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
      >
        <WhatsAppIcon className="size-4 shrink-0" />
        {t(dict.detail.parkingAsk)}
        <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </a>
    </div>
  );
}
