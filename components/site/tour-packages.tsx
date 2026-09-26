"use client";

import { Check, FileDown } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { dict } from "@/lib/dictionary";
import { daysLabel, type TourPackage } from "@/lib/tour-packages";
import { cn, formatAmount } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * The tour packages on /tour - panel data, shown only while at least one is
 * active (2026-09-27). Choosing one selects it in the booking form below and
 * scrolls there: the card is where the decision is made, the form is where
 * it is sent, and making the visitor pick it twice would lose some of them.
 *
 * A package with no price says "on request" rather than hiding the line:
 * a missing price reads as a mistake, a stated one as a policy.
 */
export function TourPackages({
  packages,
  chosen,
  onChoose,
  bankDetailsHref,
}: {
  packages: TourPackage[];
  chosen: string | null;
  onChoose: (id: string) => void;
  bankDetailsHref: string | null;
}) {
  const { t, locale } = useLocale();

  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="font-display text-[1.6rem] leading-tight text-petrol sm:text-[1.9rem]">
            {t(dict.tour.packagesTitle)}
          </h2>
          <p className="mt-3 text-[0.9rem] leading-relaxed text-petrol/80">
            {t(dict.tour.packagesLead)}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((entry, index) => {
          const active = entry.id === chosen;
          const summary = t(entry.summary);
          return (
            <Reveal key={entry.id} delay={index % 3}>
              <article
                className={cn(
                  "flex h-full flex-col rounded-2xl border bg-surface p-5 transition-colors duration-300 sm:p-6",
                  active ? "border-brand-600" : "border-rule",
                )}
              >
                <h3 className="font-display text-[1.35rem] leading-snug text-petrol">
                  {t(entry.name)}
                </h3>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  {/* A price is set like one; "on request" is a sentence, and
                      at the price's size it read as a second heading. */}
                  {entry.priceUsd ? (
                    <span className="font-display text-[1.5rem] leading-none text-petrol tabular-nums">
                      ${formatAmount(entry.priceUsd)}
                    </span>
                  ) : (
                    <span className="text-[0.95rem] leading-none font-medium text-petrol/85">
                      {t(dict.tour.priceOnRequest)}
                    </span>
                  )}
                  <span className="text-[0.82rem] text-petrol/70">{daysLabel(entry.days, locale)}</span>
                </p>
                {summary && (
                  <p className="mt-3 text-[0.86rem] leading-relaxed text-petrol/80">{summary}</p>
                )}

                {entry.includes.length > 0 && (
                  <div className="mt-5 border-t border-rule pt-4">
                    <p className="eyebrow text-[0.625rem] text-petrol/70">{t(dict.tour.included)}</p>
                    <ul className="mt-3 flex flex-col gap-2">
                      {entry.includes.map((item, at) => (
                        <li key={at} className="grid grid-cols-[auto_1fr] gap-2.5 text-[0.86rem] leading-snug text-petrol/85">
                          <Check className="mt-0.5 size-3.5 text-brand-700" />
                          {t(item)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-auto pt-6">
                  <button
                    type="button"
                    onClick={() => onChoose(entry.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[0.84rem] transition-colors duration-300",
                      active
                        ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700"
                        : "border-rule text-petrol/85 hover:border-petrol/30 hover:text-petrol",
                    )}
                  >
                    {active && <Check className="size-4" />}
                    {t(active ? dict.tour.packageChosen : dict.tour.choosePackage)}
                  </button>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="max-w-xl text-[0.84rem] leading-relaxed text-petrol/80">
          {t(dict.tour.paymentNote)}
        </p>
        {bankDetailsHref && (
          <a
            href={bankDetailsHref}
            download
            className="inline-flex items-center gap-2 rounded-xl border border-rule bg-surface px-4 py-2.5 text-[0.82rem] text-petrol/85 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
          >
            <FileDown className="size-4 text-brand-700" />
            {t(dict.vip.bankDetails)}
          </a>
        )}
      </div>
    </div>
  );
}
