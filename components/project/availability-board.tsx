"use client";

import { useMemo, useRef, useState } from "react";
import { ApartmentDrawing } from "./apartment-drawing";
import { ArrowUpRight } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { useSettings } from "@/components/site/settings-context";
import {
  UNIT_STATUSES,
  UNIT_VIEWS,
  blocksOf,
  countsOf,
  floorsOf,
  planIndexOf,
  plansOf,
  type Availability,
  type AvailabilityUnit,
  type UnitStatus,
  type UnitView,
} from "@/lib/availability";
import type { Project } from "@/lib/data";
import { layoutMatchFor } from "@/lib/layout-images";
import { dict, fill } from "@/lib/dictionary";
import { leadProjectOf } from "@/lib/leads";
import { cn, formatAmount } from "@/lib/utils";

/**
 * The availability board: every apartment of the project by floor, top floor
 * first, coloured by status - the chessboard a developer's sales office keeps
 * on its wall, from the spreadsheet the broker uploads (lib/availability.ts).
 *
 * ## Status inside the palette
 *
 * The palette is locked, so there is no green and no amber here. Available
 * is the brand terracotta - the one colour on this site that means "this is
 * the action" - reserved is a petrol hatch, sold is muted and struck through.
 * Unreleased stock has a dashed outline without a strike. Four shapes as
 * well as tints, so no colour is mistaken for proof that an apartment sold.
 *
 * ## Filters dim, they do not delete
 *
 * An apartment the filter excludes keeps its place as an empty outline, so
 * the building keeps its shape and "sea view, only available" reads as where
 * in the tower those apartments are, not as a shorter list. The outline has
 * no number: nothing faint enough to read as "filtered out" is legible
 * enough to carry text (the /70 floor).
 */

const CELL: Record<UnitStatus, string> = {
  available: "border-brand-600/45 bg-brand-600/10 text-brand-700 hover:bg-brand-600/20",
  reserved:
    "border-petrol/25 text-petrol/80 hover:border-petrol/45 bg-[repeating-linear-gradient(135deg,transparent_0_4px,color-mix(in_oklab,var(--color-petrol)_13%,transparent)_4px_6px)]",
  sold: "border-rule bg-petrol/[0.04] text-petrol/70 line-through hover:border-petrol/30",
  unavailable: "border-dashed border-petrol/40 bg-surface text-petrol/80 hover:bg-petrol/4",
};

const keyOf = (unit: AvailabilityUnit) => `${unit.block}\u0000${unit.number}`;

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-[0.76rem] whitespace-nowrap transition-colors",
        active ? "border-petrol bg-petrol text-ivory" : "border-rule text-petrol/80 hover:border-petrol/40 hover:text-petrol",
      )}
    >
      {children}
    </button>
  );
}

export function AvailabilityBoard({ availability, project }: { availability: Availability; project: Project }) {
  const { t } = useLocale();
  const { units } = availability;
  const blocks = useMemo(() => blocksOf(units), [units]);
  const layouts = useMemo(() => plansOf(units, project.plans), [units, project.plans]);
  const views = useMemo(() => UNIT_VIEWS.filter((view) => units.some((unit) => unit.views.includes(view))), [units]);
  const counts = useMemo(() => countsOf(units), [units]);

  const [block, setBlock] = useState(blocks[0] ?? "");
  const [layout, setLayout] = useState("");
  const [view, setView] = useState<UnitView | "">("");
  const [status, setStatus] = useState<UnitStatus | "">("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);

  const floors = useMemo(() => floorsOf(units.filter((unit) => unit.block === block)), [units, block]);
  const matches = (unit: AvailabilityUnit) =>
    (!layout || unit.plan === layout) &&
    (!view || unit.views.includes(view)) &&
    (!status || unit.status === status);
  const anyMatch = floors.some((floor) => floor.units.some(matches));
  const selected = units.find((unit) => keyOf(unit) === selectedKey) ?? null;

  // Digits, not a month name: "27.09.2026" reads the same in all five
  // languages, while month names depend on the ICU data of the server and
  // of each browser - measured printing English on the Georgian page. The
  // time zone is fixed so both sides print the same day.
  const updated = availability.updatedAt
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Asia/Tbilisi",
      })
        .format(new Date(availability.updatedAt))
        .replaceAll("/", ".")
    : null;

  function choose(unit: AvailabilityUnit) {
    setSelectedKey(keyOf(unit));
    // On a phone the card is below the board: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="min-w-0 lg:col-span-8">
        <p className="text-[0.95rem] text-petrol/80">
          <span className="font-medium text-petrol">
            {fill(t(dict.availability.summary), { n: counts.available, total: counts.total })}
          </span>
          {updated && <span className="text-petrol/70"> · {fill(t(dict.availability.updated), { date: updated })}</span>}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {blocks.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t(dict.availability.block)}>
              {blocks.map((entry) => (
                <Chip key={entry} active={entry === block} onClick={() => setBlock(entry)}>
                  {t(dict.availability.block)} {entry}
                </Chip>
              ))}
            </div>
          )}
          {layouts.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t(dict.availability.layout)}>
              <Chip active={layout === ""} onClick={() => setLayout("")}>
                {t(dict.availability.allLayouts)}
              </Chip>
              {layouts.map((entry) => (
                <Chip key={entry} active={entry === layout} onClick={() => setLayout(entry)}>
                  {layoutName(entry, project, t)}
                </Chip>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {views.length > 0 && (
              <>
                <Chip active={view === ""} onClick={() => setView("")}>
                  {t(dict.availability.anyView)}
                </Chip>
                {views.map((entry) => (
                  <Chip key={entry} active={entry === view} onClick={() => setView(entry)}>
                    {t(dict.availability.views[entry])}
                  </Chip>
                ))}
              </>
            )}
            <Chip active={status === "available"} onClick={() => setStatus((value) => value === "available" ? "" : "available")}>
              {t(dict.availability.onlyAvailable)}
            </Chip>
          </div>
        </div>

        <ul aria-label={t(dict.availability.heading)} className="mt-6 flex flex-wrap gap-x-3 gap-y-2 text-[0.76rem] text-petrol/80">
          {UNIT_STATUSES.map((entry) => (
            <li key={entry}>
              <button type="button" aria-pressed={status === entry} onClick={() => setStatus(value => value === entry ? "" : entry)}
                className={cn("flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors", status === entry ? "border-petrol bg-petrol/5" : "border-transparent hover:border-rule")}>
                <span className={cn("inline-block size-4 rounded border", CELL[entry])} aria-hidden />
                {t(dict.availability.status[entry])}
                <span className="text-petrol/70 tabular-nums">{counts[entry]}</span>
              </button>
            </li>
          ))}
        </ul>

        {/* Scrolls sideways on a phone and down on a tall tower, with the
            floor numbers held in place while the apartments move. */}
        <div
          className={cn(
            // `w-fit`: the box hugs a narrow building rather than leaving
            // half of itself empty beside six columns.
            "mt-5 w-fit max-w-full overflow-auto rounded-xl border border-rule bg-surface",
            floors.length > 14 && "max-h-[38rem]",
          )}
        >
          <table className="border-separate border-spacing-1 p-1.5 sm:border-spacing-1.5 sm:p-2">
            <caption className="sr-only">{t(dict.availability.heading)}</caption>
            <tbody>
              {floors.map(({ floor, units: row }) => (
                <tr key={floor}>
                  <th
                    scope="row"
                    className="sticky left-0 z-[1] bg-surface pr-1.5 text-right text-[0.72rem] font-normal text-petrol/70 tabular-nums sm:pr-2"
                  >
                    <span className="sr-only">{t(dict.availability.floor)} </span>
                    {floor}
                  </th>
                  {row.map((unit) => (
                    <td key={keyOf(unit)} className="p-0">
                      {matches(unit) ? (
                        <button
                          type="button"
                          onClick={() => choose(unit)}
                          aria-pressed={keyOf(unit) === selectedKey}
                          aria-label={`${fill(t(dict.availability.apartment), { n: unit.number })}, ${t(dict.availability.floor)} ${unit.floor}, ${t(dict.availability.status[unit.status])}`}
                          className={cn(
                            "flex h-10 min-w-11 items-center justify-center rounded-md border px-1 text-[0.72rem] font-medium tabular-nums transition-colors sm:min-w-12 sm:px-1.5",
                            CELL[unit.status],
                            keyOf(unit) === selectedKey && "ring-2 ring-brand-600 ring-offset-2 ring-offset-surface",
                          )}
                        >
                          {unit.number}
                        </button>
                      ) : (
                        <span aria-hidden className="block h-10 min-w-11 rounded-md border border-dashed border-rule sm:min-w-12" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!anyMatch && <p className="mt-4 text-[0.86rem] text-petrol/80">{t(dict.availability.none)}</p>}
      </div>

      <div ref={detail} className="scroll-mt-28 lg:col-span-4">
        <div className="rounded-2xl border border-rule bg-surface p-6 lg:sticky lg:top-28">
          {selected ? (
            <UnitDetail key={keyOf(selected)} unit={selected} project={project} />
          ) : (
            <p className="text-[0.9rem] leading-relaxed text-petrol/80">{t(dict.availability.hint)}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/** The layout as the visitor's language names it, when it is one of the project's plans. */
function layoutName(plan: string, project: Project, t: ReturnType<typeof useLocale>["t"]): string {
  const index = planIndexOf(plan, project.plans);
  return index >= 0 ? t(project.plans[index].name) : plan;
}

function UnitDetail({ unit, project }: { unit: AvailabilityUnit; project: Project }) {
  const { t, locale } = useLocale();
  const { wa, gel } = useSettings();
  const captureLead = useLeadCapture();

  const planIndex = planIndexOf(unit.plan, project.plans);
  const plan = planIndex >= 0 ? project.plans[planIndex] : null;
  const match = layoutMatchFor(unit, project.layoutImages);
  const drawing = match?.image ?? null;
  const layout = unit.plan ? layoutName(unit.plan, project, t) : "";
  const title = fill(t(dict.availability.apartment), { n: unit.number });
  const forSale = unit.status === "available";
  // Unreleased stock has no offer either. Retain the stored figure for the
  // office, but never advertise it as a price the visitor can pay.
  const showPrice = unit.status === "available" || unit.status === "reserved";
  const price = showPrice ? unit.priceUsd : null;

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const message = fill(t(forSale ? dict.availability.enquiry : unit.status === "unavailable" ? dict.availability.unavailableEnquiry : dict.availability.similarEnquiry), {
    project: project.name,
    n: unit.block ? `${unit.block}-${unit.number}` : unit.number,
    floor: unit.floor,
  });

  const facts: [string, string][] = [
    [t(dict.availability.floor), String(unit.floor)],
    [t(dict.detail.planArea), `${unit.areaSqm} m²`],
  ];
  if (unit.block) facts.unshift([t(dict.availability.block), unit.block]);
  if (layout) facts.push([t(dict.availability.layout), layout]);
  if (unit.views.length > 0) {
    facts.push([t(dict.availability.view), unit.views.map((entry) => t(dict.availability.views[entry])).join(", ")]);
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[1.6rem] leading-tight text-petrol">{title}</h3>
        <span className={cn("mt-1 rounded-full border px-2.5 py-1 text-[0.7rem] font-medium whitespace-nowrap", CELL[unit.status])}>
          {t(dict.availability.status[unit.status])}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-rule pt-5">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="eyebrow text-petrol/70">{label}</dt>
            <dd className="mt-1.5 text-[0.95rem] text-petrol tabular-nums">{value}</dd>
          </div>
        ))}
        {showPrice && (
          <div className="col-span-2">
            <dt className="eyebrow text-petrol/70">{t(dict.availability.price)}</dt>
            {price ? (
              <>
                <dd className="mt-1.5 font-display text-[1.5rem] text-petrol tabular-nums">${formatAmount(price)}</dd>
                <dd className="text-[0.78rem] text-petrol/70 tabular-nums">≈ ₾{formatAmount(gel(price))}</dd>
              </>
            ) : (
              <dd className="mt-1.5 text-[0.95rem] text-petrol">{t(dict.availability.onRequest)}</dd>
            )}
          </div>
        )}
      </dl>

      {/*
       * This apartment's own drawing when the project has one for its number
       * or area; otherwise the type's picture, said to be an example. Showing
       * one 52 m² render for every one-bedroom flat from 41 to 84 m² is what
       * the founders caught (2026-09-30) - see lib/layout-images.ts. A picture
       * matched by area alone, not by number or the building's exact area, is
       * captioned too: it is the right size, not necessarily this plan.
       */}
      {(drawing || plan?.planImage) && (
        <ApartmentDrawing
          src={drawing?.image ?? plan!.planImage}
          title={title}
          projectName={project.name}
          details={[unit.block && `${t(dict.availability.block)} ${unit.block}`, `${unit.areaSqm} m²`, layout].filter(Boolean).join(" · ")}
          caption={!drawing ? t(dict.availability.exampleLayout) : !match?.exact ? t(dict.availability.similarLayout) : undefined}
        />
      )}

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
              name: [title, unit.block && `${t(dict.availability.block)} ${unit.block}`, layout].filter(Boolean).join(" · "),
              areaSqm: unit.areaSqm,
              priceFromUsd: price ?? 0,
            },
            message,
          })
        }
        className={cn(
          "group mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-[0.82rem] font-medium tracking-[0.02em] transition-colors duration-300",
          forSale
            ? "bg-brand-600 text-on-brand hover:bg-brand-700"
            : "border border-rule text-petrol hover:border-petrol/30 hover:bg-petrol/4",
        )}
      >
        <WhatsAppIcon className="size-4 shrink-0" />
        {t(forSale ? dict.availability.ask : dict.detail.soldCta)}
        <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </a>
    </div>
  );
}
