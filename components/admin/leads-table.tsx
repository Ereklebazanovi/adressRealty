"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle } from "lucide-react";
import { setLeadStatus, type LeadRow } from "@/lib/firebase/leads-admin";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  STATUS_META,
  channelLabel,
  formatWhen,
  localeLabel,
  placementLabel,
  ui,
  unitLabel,
} from "./copy";
import { StatusSelect } from "./status-select";
import { useLeads } from "./use-leads";

type Filter = LeadStatus | "all";

export function LeadsTable() {
  const { rows, loading, error } = useLeads();
  const [filter, setFilter] = useState<Filter>("all");

  /** Ids with a status write in flight, so the chip can dim rather than lie. */
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [writeError, setWriteError] = useState<string | null>(null);

  // One subscription holds the whole pipeline, so the counts are free and the
  // filter costs nothing — no second query, no composite index. See
  // `watchLeads` for where that tradeoff is set.
  const counts = useMemo(() => {
    const tally = new Map<LeadStatus, number>();
    for (const row of rows) {
      tally.set(row.status, (tally.get(row.status) ?? 0) + 1);
    }
    return tally;
  }, [rows]);

  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.status === filter)),
    [rows, filter],
  );

  async function changeStatus(row: LeadRow, status: LeadStatus) {
    setPending((current) => new Set(current).add(row.id));
    setWriteError(null);
    try {
      await setLeadStatus(row.id, status);
      // No local state update: the snapshot listener delivers the new value,
      // so the table shows what Firestore actually holds rather than what we
      // hoped it would hold.
    } catch {
      setWriteError("სტატუსი ვერ შეინახა. სცადეთ ხელახლა.");
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(row.id);
        return next;
      });
    }
  }

  if (error) return <Notice text={error} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterRow
          filter={filter}
          onChange={setFilter}
          total={rows.length}
          counts={counts}
        />
        {/* The dot is the only thing saying this table is live, which is worth
            one line: a broker watching it should know a new lead will land on
            its own. */}
        {!loading && (
          <span className="inline-flex items-center gap-2 text-[0.7rem] tracking-[0.08em] text-petrol/55 uppercase">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#1f7a4d]/60 dark:bg-[#5fd39b]/60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-[#1f7a4d] dark:bg-[#5fd39b]" />
            </span>
            {ui.live}
          </span>
        )}
      </div>

      <AnimatePresence>
        {writeError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <p className="mt-5 flex items-center gap-2.5 rounded-xl border border-brand-600/30 bg-brand-600/8 px-4 py-3 text-[0.8rem] text-brand-700">
              <AlertTriangle className="size-4 shrink-0" />
              {writeError}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <Notice text={ui.loading} />
      ) : visible.length === 0 ? (
        <Notice text={rows.length === 0 ? ui.leadsEmpty : ui.leadsEmptyFiltered} />
      ) : (
        /* Six columns do not fit a phone, and a table that reflows into cards
           is two layouts to keep in step. So it stays a table and scrolls,
           with the two narrowest columns dropped on small screens. */
        <div className="mt-7 overflow-x-auto rounded-2xl border border-rule">
          <table className="w-full min-w-[46rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-rule bg-surface-2">
                <Th className="w-[9.5rem]">{ui.colDate}</Th>
                <Th>{ui.colProject}</Th>
                <Th className="w-[7rem]">{ui.colUnit}</Th>
                <Th className="hidden w-[7rem] sm:table-cell">
                  {ui.colChannel}
                </Th>
                <Th className="hidden w-[4.5rem] md:table-cell">
                  {ui.colLanguage}
                </Th>
                <Th className="w-[13rem]">{ui.colStatus}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-rule/70 bg-surface transition-colors duration-300 last:border-b-0 hover:bg-surface-2/60"
                >
                  <Td className="align-top text-[0.78rem] whitespace-nowrap text-petrol/75 tabular-nums">
                    {formatWhen(row.createdAt)}
                  </Td>

                  <Td className="align-top">
                    {/* A form lead leads with the person, not the project:
                        the broker's next action is to dial this number, and
                        the number is a link so it can be dialled from the
                        phone the panel is open on. */}
                    {(row.contactName || row.phone) && (
                      <p className="mb-1.5 flex flex-wrap items-baseline gap-x-2.5 text-[0.85rem]">
                        {row.contactName && (
                          <span className="font-medium text-petrol">
                            {row.contactName}
                          </span>
                        )}
                        {row.phone && (
                          <a
                            href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}
                            className="text-[0.8rem] whitespace-nowrap text-brand-700 tabular-nums hover:underline"
                          >
                            {row.phone}
                          </a>
                        )}
                      </p>
                    )}
                    <p className="text-[0.85rem] text-petrol">
                      {row.project?.name ?? ui.noProject}
                    </p>
                    {/* The sentence the visitor actually sent is the single
                        most useful thing on the row, so it gets the space the
                        placement label would otherwise take. */}
                    {row.message && (
                      <p
                        title={row.message}
                        className="mt-1 max-w-[26rem] truncate text-[0.74rem] leading-relaxed text-petrol/60"
                      >
                        {row.message}
                      </p>
                    )}
                    <p className="mt-1.5 text-[0.68rem] tracking-[0.06em] text-petrol/45 uppercase">
                      {placementLabel(row.placement)}
                      {row.country ? ` · ${row.country}` : ""}
                    </p>
                  </Td>

                  <Td className="align-top">
                    {row.unit ? (
                      <>
                        <p className="text-[0.82rem] whitespace-nowrap text-petrol">
                          {unitLabel(row.unit.name)}
                        </p>
                        <p className="mt-1 text-[0.72rem] whitespace-nowrap text-petrol/60 tabular-nums">
                          {row.unit.areaSqm} m² · $
                          {formatAmount(row.unit.priceFromUsd)}
                        </p>
                      </>
                    ) : (
                      <span className="text-[0.82rem] text-petrol/45">
                        {ui.noUnit}
                      </span>
                    )}
                  </Td>

                  <Td className="hidden align-top text-[0.8rem] whitespace-nowrap text-petrol/80 sm:table-cell">
                    {channelLabel(row.channel)}
                  </Td>

                  <Td className="hidden align-top md:table-cell">
                    <span className="text-[0.72rem] tracking-[0.1em] text-petrol/70">
                      {localeLabel(row.locale)}
                    </span>
                  </Td>

                  <Td className="align-top">
                    <StatusSelect
                      value={row.status}
                      busy={pending.has(row.id)}
                      onChange={(status) => changeStatus(row, status)}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Status filter, with the funnel's own order and a live count on each. */
function FilterRow({
  filter,
  onChange,
  total,
  counts,
}: {
  filter: Filter;
  onChange: (filter: Filter) => void;
  total: number;
  counts: Map<LeadStatus, number>;
}) {
  return (
    <div role="group" aria-label={ui.colStatus} className="flex flex-wrap gap-2">
      <Chip
        active={filter === "all"}
        onClick={() => onChange("all")}
        label={ui.filterAll}
        count={total}
      />
      {LEAD_STATUSES.map((status) => (
        <Chip
          key={status}
          active={filter === status}
          onClick={() => onChange(status)}
          label={STATUS_META[status].label}
          count={counts.get(status) ?? 0}
          dot={STATUS_META[status].dot}
        />
      ))}
    </div>
  );
}

function Chip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[0.78rem] transition-colors duration-300",
        active
          ? "border-brand-600/45 text-brand-700"
          : "border-rule text-petrol/70 hover:border-petrol/30 hover:text-petrol/90",
      )}
    >
      {active && (
        <motion.span
          layoutId="lead-filter"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute inset-0 rounded-xl bg-brand-600/12"
        />
      )}
      <span className="relative flex items-center gap-2">
        {dot && <span className={cn("size-1.5 rounded-full", dot)} />}
        {label}
        <span className="text-petrol/50 tabular-nums">{count}</span>
      </span>
    </button>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p className="mt-7 rounded-2xl border border-rule bg-surface px-6 py-14 text-center text-[0.85rem] text-petrol/60">
      {text}
    </p>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "eyebrow px-5 py-3.5 text-[0.625rem] font-semibold text-petrol/60",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-5 py-4", className)}>{children}</td>;
}
