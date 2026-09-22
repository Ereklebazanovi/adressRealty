"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { setLeadStatus, type LeadRow } from "@/lib/firebase/leads-admin";
import { isLocale, pick } from "@/lib/i18n";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads";
import { cn, formatAmount } from "@/lib/utils";
import {
  Badge,
  buttonClass,
  Callout,
  Chip,
  DOTS,
  EmptyState,
  ROW,
  Segmented,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import {
  STATUS_META,
  formatWhen,
  localeLabel,
  placementLabel,
  ui,
  unitLabel,
} from "./copy";
import { ActivityTable } from "./activity-table";
import { PromoteToContact } from "./promote-to-contact";
import { StatusSelect } from "./status-select";
import { useLeads } from "./use-leads";

type Filter = LeadStatus | "all";
type View = "requests" | "activity";

/**
 * The panel's home screen, and the one place the word "lead" had to stop
 * meaning two things.
 *
 * `/api/leads` records two events that share a collection and share nothing
 * else. A `form` lead is a person who stayed, typed a name and a number, and
 * is waiting for the phone to ring - it is a task, it raises an email to the
 * office, and it has a status worth moving. The other three channels are
 * click-throughs: the visitor left for WhatsApp, the dialler or a mail
 * client, and what is recorded is the intent. There is no name, no number and
 * nothing to do - the conversation is already open somewhere the panel cannot
 * see.
 *
 * Shown in one table they read as one kind of thing, and the twenty rows that
 * cannot be acted on bury the two that must be. So each half is its own
 * subscription with its own limit - see `useLeads` for why that has to happen
 * in the query rather than here - and a control names both.
 *
 * Which also answers the question the old table could not: a status dropdown
 * on a WhatsApp click-through invited a broker to mark "contacted" something
 * they had no way of contacting.
 */
export function LeadsTable() {
  const { requests, activity, loading, error, indexUrl } = useLeads();
  const [view, setView] = useState<View>("requests");

  if (error) {
    return (
      <EmptyState
        text={error}
        action={
          indexUrl && (
            /*
             * The one-click fix, handed over rather than described. Firestore
             * returns this link already carrying the project, the collection
             * and the exact fields; pressing it and pressing Create is the
             * whole remedy, and nobody should have to be told where in the
             * console to look for it.
             */
            <a
              href={indexUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("primary")}
            >
              <ExternalLink className="size-3.5" />
              {ui.createIndex}
            </a>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label={ui.leads}>
          <Chip
            active={view === "requests"}
            onClick={() => setView("requests")}
            label={ui.viewRequests}
            count={requests.length}
          />
          <Chip
            active={view === "activity"}
            onClick={() => setView("activity")}
            label={ui.viewActivity}
            count={activity.length}
          />
        </Segmented>

        {/* The dot is the only thing saying this table is live, which is worth
            one line: a broker watching it should know a new lead will land on
            its own. */}
        {!loading && (
          <span className="inline-flex items-center gap-1.5 text-[0.7rem] tracking-[0.06em] text-petrol/70 uppercase">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#15803d]/60 dark:bg-[#4ade80]/60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-[#15803d] dark:bg-[#4ade80]" />
            </span>
            {ui.live}
          </span>
        )}
      </div>

      {/* Which half is on screen decides what the sentence under it says, so
          the explanation is never the wrong one. */}
      <p className="max-w-2xl text-[0.78rem] leading-relaxed text-petrol/80">
        {view === "requests" ? ui.requestsLead : ui.activityLead}
      </p>

      {loading ? (
        <EmptyState text={ui.loading} />
      ) : view === "requests" ? (
        <RequestsTable rows={requests} />
      ) : (
        <ActivityTable rows={activity} />
      )}
    </div>
  );
}

/* ------------------------------- requests -------------------------------- */

/**
 * The pipeline proper: the leads a broker has to work.
 *
 * Dense on purpose: the question this screen answers is "who have I not
 * called yet", and the answer is only readable if twenty rows fit on a
 * laptop. So the row is two lines of type at 0.8rem rather than the site's
 * airy card, and the status column is a coloured control that is also the way
 * to move a lead along.
 *
 * No channel column - every row here is `form` by construction, and a column
 * reading "ფორმა" twenty times down is a column of nothing. The placement
 * takes its place, because that is what actually differs: a tour booking is a
 * person proposing to fly in, and a 404 enquiry means a link the office is
 * still circulating is broken.
 */
function RequestsTable({ rows }: { rows: LeadRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  /** Ids with a status write in flight, so the chip can dim rather than lie. */
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [writeError, setWriteError] = useState<string | null>(null);

  // The status filter stays in memory: one index per status would be five
  // more to deploy, this half already fits in one subscription, and counting
  // over what is already here is what makes the per-status numbers free.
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

  return (
    <div className="flex flex-col gap-3">
      <FilterRow
        filter={filter}
        onChange={setFilter}
        total={rows.length}
        counts={counts}
      />

      {writeError && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {writeError}
        </Callout>
      )}

      {visible.length === 0 ? (
        <EmptyState
          text={rows.length === 0 ? ui.requestsEmpty : ui.leadsEmptyFiltered}
        />
      ) : (
        /* Five columns do not fit a phone, and a table that reflows into cards
           is two layouts to keep in step. So it stays a table and scrolls,
           with the narrowest column dropped on small screens. */
        <TableFrame>
          <Table minWidth="44rem">
            <thead>
              <tr>
                <Th className="w-34">{ui.colDate}</Th>
                <Th>{ui.colProject}</Th>
                <Th className="w-28">{ui.colUnit}</Th>
                <Th className="hidden w-16 md:table-cell">{ui.colLanguage}</Th>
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
                    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      {row.email && (
                        <>
                          <a
                            href={`mailto:${row.email}`}
                            className="text-[0.78rem] break-all text-brand-700 hover:underline"
                          >
                            {row.email}
                          </a>
                          {row.consent && (
                            <Badge tone="positive">{ui.leadConsent}</Badge>
                          )}
                        </>
                      )}
                      {/* Outside the address, since the contact book started
                          accepting a number instead of one. The phone is
                          required on both site forms and the address is not,
                          so this button used to be missing from the majority
                          of the rows that most deserved it. */}
                      <PromoteToContact row={row} />
                    </p>

                    <p className="text-petrol/90">
                      {row.project?.name ?? ui.noProject}
                    </p>
                    {/* The sentence the visitor actually sent is the single
                        most useful thing on the row, so it gets the space the
                        placement label would otherwise take. */}
                    {row.message && (
                      <p
                        title={row.message}
                        className="mt-0.5 max-w-[26rem] truncate text-[0.74rem] text-petrol/80"
                      >
                        {row.message}
                      </p>
                    )}
                    <p className="mt-0.5 text-[0.68rem] text-petrol/70">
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
                        <p className="mt-0.5 text-[0.72rem] whitespace-nowrap text-petrol/70 tabular-nums">
                          {row.unit.areaSqm} m² · $
                          {formatAmount(row.unit.priceFromUsd)}
                        </p>
                      </>
                    ) : (
                      <span className="text-petrol/70">{ui.noUnit}</span>
                    )}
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
 * Only over the requests: a click-through has a status because every stored
 * lead does, and it is meaningless there.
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
    <Segmented label={ui.colStatus} className={cn("self-start")}>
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
    </Segmented>
  );
}
