"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Mail, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import type { LeadRow } from "@/lib/firebase/leads-admin";
import { LEAD_CHANNELS, type LeadChannel } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import {
  Badge,
  Callout,
  Chip,
  EmptyState,
  ROW,
  Segmented,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import {
  channelLabel,
  formatWhen,
  localeLabel,
  placementLabel,
  ui,
  unitLabel,
} from "./copy";
import { DeleteSelected, SelectCell, SelectHead, useLeadSelection } from "./lead-delete";

/**
 * The half of the pipeline nobody can act on, shown as what it is.
 *
 * Every row here is a visitor who pressed WhatsApp, the dialler or a mail
 * link and left. The conversation opened somewhere the panel cannot reach,
 * and no name, number or address was ever collected - so this table offers no
 * status control, no reply button and no promotion, because all three would
 * be an invitation to do something impossible.
 *
 * What it offers instead is the only question these rows can answer:
 * **what is converting?** Which project, which apartment, which language,
 * which country, and which button on the page. That is a report, so it is
 * laid out as one - the channel is a filter with a count rather than a column
 * of repeated words, and the projects that draw the most clicks are named
 * above the table where a broker will actually read them.
 *
 * Deliberately not a chart. Three channels and a handful of projects are
 * fewer numbers than a chart earns, and a broker scanning this wants the name
 * of the project, not its bar.
 */

type Filter = LeadChannel | "all";

/** The three click-through channels, in the order the site offers them. */
const CHANNELS = LEAD_CHANNELS.filter(
  (channel): channel is Exclude<LeadChannel, "form"> => channel !== "form",
);

const CHANNEL_ICONS: Record<string, ReactNode> = {
  whatsapp: <WhatsAppIcon className="size-3.5" />,
  call: <Phone className="size-3.5" />,
  email: <Mail className="size-3.5" />,
};

/** How many projects the strip names before it stops being a sentence. */
const TOP_PROJECTS = 4;

export function ActivityTable({ rows }: { rows: LeadRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const tally = new Map<string, number>();
    for (const row of rows) {
      tally.set(row.channel, (tally.get(row.channel) ?? 0) + 1);
    }
    return tally;
  }, [rows]);

  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.channel === filter)),
    [rows, filter],
  );

  /*
   * Counted over the filtered view, not over everything: a broker who has
   * just narrowed to WhatsApp is asking which projects draw WhatsApp clicks,
   * and a strip that kept answering about all three would be answering a
   * question nobody asked.
   */
  const top = useMemo(() => {
    const tally = new Map<string, number>();
    for (const row of visible) {
      const name = row.project?.name;
      if (name) tally.set(name, (tally.get(name) ?? 0) + 1);
    }
    return [...tally.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_PROJECTS);
  }, [visible]);

  const selection = useLeadSelection(visible.map((row) => row.id));

  if (rows.length === 0) return <EmptyState text={ui.activityEmpty} />;

  return (
    <div className="flex flex-col gap-3">
      <Segmented label={ui.colChannel} className="self-start">
        <Chip
          active={filter === "all"}
          onClick={() => setFilter("all")}
          label={ui.filterAll}
          count={rows.length}
        />
        {CHANNELS.map((channel) => (
          <Chip
            key={channel}
            active={filter === channel}
            onClick={() => setFilter(channel)}
            label={channelLabel(channel)}
            count={counts.get(channel) ?? 0}
            icon={CHANNEL_ICONS[channel]}
          />
        ))}
      </Segmented>

      {/* One line, and the single most useful thing on the screen: the
          projects people are actually writing about. */}
      {top.length > 0 && (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.76rem] text-petrol/80">
          <span className="text-[0.68rem] tracking-[0.08em] text-petrol/70 uppercase">
            {ui.activityTop}
          </span>
          {top.map(([name, count]) => (
            <span key={name} className="whitespace-nowrap">
              {name}{" "}
              <span className="text-petrol/70 tabular-nums">{count}</span>
            </span>
          ))}
        </p>
      )}

      <DeleteSelected selection={selection} />

      {visible.length === 0 ? (
        <EmptyState text={ui.activityEmptyFiltered} />
      ) : (
        <TableFrame>
          <Table minWidth="44rem">
            <thead>
              <tr>
                <SelectHead selection={selection} label="ყველა ხილული ჩანაწერის მონიშვნა" />
                <Th className="w-34">{ui.colDate}</Th>
                <Th className="w-28">{ui.colChannel}</Th>
                <Th>{ui.colProject}</Th>
                <Th className="w-28">{ui.colUnit}</Th>
                <Th className="hidden w-24 md:table-cell">
                  {ui.colPlacement}
                </Th>
                <Th className="hidden w-16 sm:table-cell">{ui.colLanguage}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className={ROW}>
                  <SelectCell selection={selection} id={row.id} label={`${formatWhen(row.createdAt)}: მონიშვნა`} />
                  <Td className="text-[0.76rem] whitespace-nowrap text-petrol/70 tabular-nums">
                    {formatWhen(row.createdAt)}
                  </Td>

                  <Td>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-petrol/80">
                      {CHANNEL_ICONS[row.channel]}
                      {channelLabel(row.channel)}
                    </span>
                  </Td>

                  <Td>
                    <p className="text-petrol/90">
                      {row.project?.name ?? ui.noProject}
                    </p>
                    {/* The country is what qualifies one of these rows: an
                        Azerbaijani click on a Batumi project is the whole
                        thesis of the site, and it is the only thing here the
                        visitor did not choose to tell us. */}
                    <p className="mt-0.5 text-[0.68rem] text-petrol/70">
                      {row.project?.location || "-"}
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

                  <Td className="hidden text-[0.74rem] text-petrol/80 md:table-cell">
                    {placementLabel(row.placement)}
                  </Td>

                  <Td className="hidden sm:table-cell">
                    <Badge>{localeLabel(row.locale)}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}

      {/* Said once, under the table, rather than as an empty cell on every
          row: these people have no contact details and never will. */}
      <Callout>{ui.activityNoContact}</Callout>
    </div>
  );
}
