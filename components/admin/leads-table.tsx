"use client";

import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { setLeadStatus, type LeadRow } from "@/lib/firebase/leads-admin";
import { isLocale, pick } from "@/lib/i18n";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads";
import { cn, formatAmount } from "@/lib/utils";
import {
  Badge,
  Callout,
  DOTS,
  EmptyState,
  ROW,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import {
  STATUS_META,
  channelLabel,
  formatWhen,
  localeLabel,
  placementLabel,
  ui,
  unitLabel,
} from "./copy";
import { PromoteToContact } from "./promote-to-contact";
import { StatusSelect } from "./status-select";
import { useLeads } from "./use-leads";

type Filter = LeadStatus | "all";

/**
 * The pipeline.
 *
 * Dense on purpose: the question a broker asks this screen is "what came in
 * and who have I not called yet", and the answer is only readable if twenty
 * rows fit on a laptop. So the row is two lines of type at 0.8rem rather than
 * the site's airy card, and the status column is a coloured control that is
 * also the way to move a lead along.
 */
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

  if (error) return <EmptyState text={error} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          <span className="inline-flex items-center gap-1.5 text-[0.7rem] tracking-[0.06em] text-petrol/50 uppercase">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#15803d]/60 dark:bg-[#4ade80]/60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-[#15803d] dark:bg-[#4ade80]" />
            </span>
            {ui.live}
          </span>
        )}
      </div>

      {writeError && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {writeError}
        </Callout>
      )}

      {loading ? (
        <EmptyState text={ui.loading} />
      ) : visible.length === 0 ? (
        <EmptyState
          text={rows.length === 0 ? ui.leadsEmpty : ui.leadsEmptyFiltered}
        />
      ) : (
        /* Six columns do not fit a phone, and a table that reflows into cards
           is two layouts to keep in step. So it stays a table and scrolls,
           with the two narrowest columns dropped on small screens. */
        <TableFrame>
          <Table minWidth="46rem">
            <thead>
              <tr>
                <Th className="w-34">{ui.colDate}</Th>
                <Th>{ui.colProject}</Th>
                <Th className="w-28">{ui.colUnit}</Th>
                <Th className="hidden w-24 sm:table-cell">
                  {ui.colChannel}
                </Th>
                <Th className="hidden w-16 md:table-cell">
                  {ui.colLanguage}
                </Th>
                <Th className="w-46">{ui.colStatus}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className={ROW}>
                  <Td className="text-[0.76rem] whitespace-nowrap text-petrol/70 tabular-nums">
                    {formatWhen(row.createdAt)}
                  </Td>

                  <Td>
                    {/* A form lead leads with the person, not the project:
                        the broker's next action is to call or reply in
                        WhatsApp, and both actions work on the phone the
                        panel is open on. */}
                    {(row.contactName || row.phone) && (
                      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        {row.contactName && (
                          <span className="font-medium text-petrol">
                            {row.contactName}
                          </span>
                        )}
                        {row.phone && (
                          <>
                            <a
                              href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}
                              className="text-[0.78rem] whitespace-nowrap text-brand-700 tabular-nums hover:underline"
                            >
                              {row.phone}
                            </a>
                            <a
                              href={`https://wa.me/${row.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                                pick(
                                  dict.contact.whatsappReply,
                                  isLocale(row.locale) ? row.locale : "az",
                                ),
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 whitespace-nowrap text-[0.74rem] font-medium text-brand-700 hover:underline"
                            >
                              <WhatsAppIcon className="size-3.5" />
                              {ui.whatsappReply}
                            </a>
                          </>
                        )}
                      </p>
                    )}

                    {/*
                     * The address, and the one button that turns a lead into
                     * somebody the office can write to again.
                     *
                     * Promotion is a broker's click rather than something the
                     * endpoint does on its own, and that is a consent
                     * decision before it is a technical one: an address given
                     * so one floor plan could be sent is not an address that
                     * belongs on a list. The broker reads the message, sees
                     * whether the box was ticked, and decides.
                     *
                     * Everything travels with it - the name, and `locale`,
                     * which is the language the visitor actually read the
                     * site in. That is the field the contact book cannot
                     * guess, and here it arrives for free.
                     */}
                    {row.email && (
                      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <a
                          href={`mailto:${row.email}`}
                          className="text-[0.78rem] break-all text-brand-700 hover:underline"
                        >
                          {row.email}
                        </a>
                        {row.consent && (
                          <Badge tone="positive">{ui.leadConsent}</Badge>
                        )}
                        <PromoteToContact row={row} />
                      </p>
                    )}

                    <p className="text-petrol/90">
                      {row.project?.name ?? ui.noProject}
                    </p>
                    {/* The sentence the visitor actually sent is the single
                        most useful thing on the row, so it gets the space the
                        placement label would otherwise take. */}
                    {row.message && (
                      <p
                        title={row.message}
                        className="mt-0.5 max-w-[26rem] truncate text-[0.74rem] text-petrol/60"
                      >
                        {row.message}
                      </p>
                    )}
                    <p className="mt-0.5 text-[0.68rem] text-petrol/45">
                      {placementLabel(row.placement)}
                      {row.country ? ` · ${row.country}` : ""}
                    </p>
                  </Td>

                  <Td>
                    {row.unit ? (
                      <>
                        <p className="whitespace-nowrap text-petrol/90">
                          {unitLabel(row.unit.name)}
                        </p>
                        <p className="mt-0.5 text-[0.72rem] whitespace-nowrap text-petrol/55 tabular-nums">
                          {row.unit.areaSqm} m² · $
                          {formatAmount(row.unit.priceFromUsd)}
                        </p>
                      </>
                    ) : (
                      <span className="text-petrol/40">{ui.noUnit}</span>
                    )}
                  </Td>

                  <Td className="hidden whitespace-nowrap text-petrol/75 sm:table-cell">
                    {channelLabel(row.channel)}
                  </Td>

                  <Td className="hidden md:table-cell">
                    <Badge>{localeLabel(row.locale)}</Badge>
                  </Td>

                  <Td>
                    <StatusSelect
                      value={row.status}
                      busy={pending.has(row.id)}
                      onChange={(status) => changeStatus(row, status)}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

/**
 * Status filter, with the funnel's own order and a live count on each.
 *
 * A segmented control rather than free-floating chips: these six are mutually
 * exclusive views of one list, and a track around them says so.
 */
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
    <div
      role="group"
      aria-label={ui.colStatus}
      className="inline-flex flex-wrap items-center gap-0.5 rounded-md border border-rule bg-surface-2 p-0.5"
    >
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
          dot={DOTS[STATUS_META[status].tone]}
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
        "inline-flex h-7 items-center gap-1.5 rounded px-2 text-[0.75rem] transition-colors",
        active
          ? "bg-surface font-medium text-petrol shadow-sm"
          : "text-petrol/60 hover:text-petrol/90",
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", dot)} />}
      {label}
      <span className="text-petrol/45 tabular-nums">{count}</span>
    </button>
  );
}
