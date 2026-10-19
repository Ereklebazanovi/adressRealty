"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Download, ExternalLink } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import {
  readAllRequests,
  setLeadStatus,
  type LeadRow,
} from "@/lib/firebase/leads-admin";
import { defaultLocale, isLocale, pick } from "@/lib/i18n";
import {
  LEAD_STATUSES,
  messengerHref,
  type LeadPreferredChannel,
  type LeadStatus,
} from "@/lib/leads";
import { cn, formatAmount } from "@/lib/utils";
import {
  Badge,
  Button,
  ButtonLink,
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
  BUDGET_LABELS,
  PREFERRED_CHANNEL_LABELS,
  PURPOSE_LABELS,
  STATUS_META,
  formatWhen,
  localeLabel,
  placementLabel,
  ui,
  unitLabel,
} from "./copy";
import { DeleteSelected, SelectCell, SelectHead, useLeadSelection } from "./lead-delete";
import { ActivityTable } from "./activity-table";
import { downloadRequests } from "./requests-export";
import { PromoteToContact } from "./promote-to-contact";
import { StatusSelect } from "./status-select";
import { useLeads } from "./use-leads";

type Filter = LeadStatus | "all";
type View = "requests" | "activity";

/**
 * The reply button for a visitor who asked for Viber or Telegram, or null
 * when WhatsApp's stays: they chose it, chose a call, or did not say.
 */
function otherApp(
  preferred: LeadPreferredChannel | null,
  phone: string,
): { href: string; label: string; title: string } | null {
  if (preferred !== "viber" && preferred !== "telegram") return null;
  const href = messengerHref(preferred, phone);
  if (!href) return null;
  return {
    href,
    label: PREFERRED_CHANNEL_LABELS[preferred],
    title: preferred === "viber" ? ui.viberReply : ui.telegramReply,
  };
}

/** "Viber · ინვესტიცია · $1M-5M", or null for a lead that answered nothing. */
function answersOf(row: LeadRow): string | null {
  const parts = [
    // The chosen broker first: it decides who in the office makes the call.
    row.broker && `${ui.leadBroker}: ${row.broker.name}`,
    row.preferredChannel && PREFERRED_CHANNEL_LABELS[row.preferredChannel],
    row.purpose && PURPOSE_LABELS[row.purpose],
    row.budget && BUDGET_LABELS[row.budget],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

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
 * Compact, not cramped — those turned out to be different things. The
 * question this screen answers is "who have I not called yet", and the
 * contact cell used to chase that by setting seven facts (name, phone, a
 * WhatsApp link, the address, a badge, a button, the project) at the same
 * size, the same weight and the same brand colour, wrapped edge to edge. It
 * did not read as dense information — it read as noise, because nothing said
 * which of the seven mattered first. The cell now has two visual blocks —
 * **identity** (who, and how to reach them) over a rule, then **context**
 * (what they asked about) — so the eye has somewhere to land before it has to
 * parse anything. That costs a few more pixels of row height in exchange for
 * a row that can actually be scanned; type stays at 0.8rem and the status
 * column stays a coloured control that is also the way to move a lead along.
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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  /*
   * Everything, not `rows`: the table holds the newest 250, the file holds
   * the pipeline. And every status, whatever the filter says - the file is
   * filtered in Excel, and one that quietly left out "lost" leads would read
   * as a complete archive when it was not.
   */
  async function onExport() {
    setExporting(true);
    setExportError(null);
    try {
      downloadRequests(await readAllRequests());
    } catch {
      setExportError(ui.exportFailed);
    } finally {
      setExporting(false);
    }
  }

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
  const selection = useLeadSelection(visible.map((row) => row.id));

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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <FilterRow
          filter={filter}
          onChange={setFilter}
          total={rows.length}
          counts={counts}
        />
        <Button
          size="sm"
          icon={<Download className="size-3.5" />}
          busy={exporting}
          disabled={exporting || rows.length === 0}
          onClick={onExport}
          title={ui.exportRequestsTitle}
        >
          {ui.exportRequests}
        </Button>
      </div>

      {(writeError || exportError) && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {writeError ?? exportError}
        </Callout>
      )}

      <DeleteSelected selection={selection} />

      {visible.length === 0 ? (
        <EmptyState
          text={rows.length === 0 ? ui.requestsEmpty : ui.leadsEmptyFiltered}
        />
      ) : (
        /* Five columns do not fit a phone, and a table that reflows into cards
           is two layouts to keep in step. So it stays a table and scrolls,
           with the narrowest column dropped on small screens. */
        <TableFrame>
          <Table minWidth="46rem">
            <thead>
              <tr>
                <SelectHead selection={selection} label="ყველა ხილული მოთხოვნის მონიშვნა" />
                <Th className="w-34">{ui.colDate}</Th>
                <Th>{ui.colProject}</Th>
                <Th className="w-28">{ui.colUnit}</Th>
                <Th className="hidden w-16 md:table-cell">{ui.colLanguage}</Th>
                <Th className="w-46">{ui.colStatus}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                // Whether the identity block (name/phone/email) has anything
                // to show at all — used both to render it and to decide
                // whether the context block below needs a divider over it.
                const identified = Boolean(
                  row.contactName || row.phone || row.email,
                );
                const other = row.phone
                  ? otherApp(row.preferredChannel, row.phone)
                  : null;
                const answers = answersOf(row);
                return (
                <tr key={row.id} className={ROW}>
                  <SelectCell selection={selection} id={row.id} label={`${row.contactName || formatWhen(row.createdAt)}: მონიშვნა`} />
                  <Td className="text-[0.76rem] whitespace-nowrap text-petrol/70 tabular-nums">
                    {formatWhen(row.createdAt)}
                  </Td>

                  <Td>
                    {/*
                     * Two blocks, not seven lines flush against the left
                     * edge.
                     *
                     * This cell used to set the name, the phone, a WhatsApp
                     * link, the address, a badge, a button, the project, the
                     * message and the placement all in the same weight and
                     * the same column, wrapping into each other — four
                     * brand-coloured links stacked with nothing to say which
                     * one mattered. It answers two different questions and
                     * now looks like it does: **who is this** (identity, top)
                     * and **what did they ask about** (context, below a
                     * rule). A broker scanning the column reads the first
                     * block to decide whether to call, and the second only
                     * once they have.
                     */}
                    <div className="flex flex-col gap-2">
                      {identified && (
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            {row.contactName && (
                              <span className="font-semibold text-petrol">
                                {row.contactName}
                              </span>
                            )}
                            {row.phone && (
                              <a
                                href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}
                                className="text-[0.78rem] whitespace-nowrap text-petrol/85 tabular-nums transition-colors hover:text-brand-700 hover:underline"
                              >
                                {row.phone}
                              </a>
                            )}
                            {/* Icon-only: a fourth full-width text link here
                                was the single biggest source of the clutter.
                                The glyph alone says "reply in WhatsApp"
                                beside a phone number without repeating it. */}
                            {row.phone && !other && (
                              <a
                                href={`https://wa.me/${row.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                                  pick(
                                    dict.contact.whatsappReply,
                                    isLocale(row.locale)
                                      ? row.locale
                                      : defaultLocale,
                                  ),
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={ui.whatsappReply}
                                className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-brand-700 transition-colors hover:bg-brand-600/10"
                              >
                                <WhatsAppIcon className="size-3.5" />
                              </a>
                            )}
                            {/*
                             * In WhatsApp's place, not beside it, when the
                             * visitor named Viber or Telegram: the button
                             * that sits by the number is the one the broker
                             * presses, and it has to be the app this person
                             * asked for. Named rather than drawn - neither
                             * mark is in the icon set, and a guessed one is
                             * worse than the word.
                             */}
                            {other && (
                              <a
                                href={other.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={other.title}
                                className="inline-flex h-6 shrink-0 items-center rounded-md px-1.5 text-[0.72rem] font-medium text-brand-700 transition-colors hover:bg-brand-600/10"
                              >
                                {other.label}
                              </a>
                            )}
                          </div>

                          {answers && (
                            <p
                              title={ui.leadAnswersTitle}
                              className="text-[0.74rem] text-petrol/80"
                            >
                              {answers}
                            </p>
                          )}

                          {row.email && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <a
                                href={`mailto:${row.email}`}
                                className="text-[0.76rem] break-all text-petrol/70 transition-colors hover:text-brand-700 hover:underline"
                              >
                                {row.email}
                              </a>
                              {row.consent && (
                                <Badge tone="positive">{ui.leadConsent}</Badge>
                              )}
                            </div>
                          )}

                          {/*
                           * The one button that turns a lead into somebody
                           * the office can write to again.
                           *
                           * Promotion is a broker's click rather than
                           * something the endpoint does on its own, and that
                           * is a consent decision before it is a technical
                           * one: an address given so one floor plan could be
                           * sent is not an address that belongs on a list.
                           * The broker reads the message, sees whether the
                           * box was ticked, and decides. Everything travels
                           * with it — the name, and `locale`, which is the
                           * field the contact book cannot guess and which
                           * arrives here for free. VIP requests use their
                           * focused flow instead, which also handles this
                           * promotion before offering a personal link.
                           */}
                          {row.placement === "vip_request" || row.placement === "vip_paid" ? (
                            <ButtonLink
                              href={`/admin/vip?lead=${encodeURIComponent(row.id)}`}
                              size="sm"
                              className="self-start"
                            >
                              {ui.continueVip}
                            </ButtonLink>
                          ) : (
                            <PromoteToContact row={row} />
                          )}
                        </div>
                      )}

                      <div
                        className={cn(
                          "flex flex-col gap-0.5",
                          identified && "border-t border-rule-soft pt-2",
                        )}
                      >
                        <p className="font-medium text-petrol/90">
                          {row.tourPackage
                            ? `${ui.tourPackage}: ${row.tourPackage.name}`
                            : (row.project?.name ?? ui.noProject)}
                        </p>
                        {/* The sentence the visitor actually sent is the
                            single most useful thing on the row. */}
                        {row.message && (
                          <p
                            title={row.message}
                            className="max-w-104 truncate text-[0.76rem] text-petrol/70"
                          >
                            {row.message}
                          </p>
                        )}
                        <p className="text-[0.68rem] text-petrol/70">
                          {placementLabel(row.placement)}
                          {row.country ? ` · ${row.country}` : ""}
                        </p>
                      </div>
                    </div>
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
                );
              })}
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
