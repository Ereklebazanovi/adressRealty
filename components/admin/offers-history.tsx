"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { watchOffers, type OfferRow } from "@/lib/firebase/offers-admin";
import { localeMeta, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FIELD_INPUT, FIELD_SHELL } from "./field";
import {
  Callout,
  EmptyState,
  ROW,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import { formatWhen, ui } from "./copy";

/**
 * What has actually been sent.
 *
 * The `offers` collection was written from the first day the offer screen
 * existed and, until this, nothing read it back - a log nobody can open is a
 * log that is not doing its job.
 *
 * It answers two questions a broker asks out loud, in this order: "have we
 * already written to this person?" and "what did we quote them?". So the
 * search box matches the address first, and the row carries the project and
 * the apartment rather than a message id.
 *
 * The address is the useful axis, not the date. Two brokers working the same
 * client from different desks is exactly the case this prevents, and it only
 * works if searching for an address is the fastest thing on the screen.
 */
export function OffersHistory() {
  const [rows, setRows] = useState<OfferRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(
    () =>
      watchOffers(
        (next) => {
          setRows(next);
          setError(null);
        },
        () => setError(ui.historyLoadError),
      ),
    [],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows ?? [];
    return (rows ?? []).filter(
      (row) =>
        row.to.includes(needle) ||
        row.projectName.toLowerCase().includes(needle) ||
        (row.sentByEmail?.toLowerCase().includes(needle) ?? false),
    );
  }, [rows, search]);

  if (error) return <Callout tone="danger">{error}</Callout>;
  if (!rows) return <EmptyState text={ui.loading} />;
  if (rows.length === 0) return <EmptyState text={ui.historyEmpty} />;

  return (
    <div className="flex flex-col gap-3">
      <label className={cn(FIELD_SHELL, "max-w-sm border-rule")}>
        <Search className="size-3.5 shrink-0 text-petrol/70" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={ui.historySearch}
          className={FIELD_INPUT}
        />
      </label>

      {visible.length === 0 ? (
        <EmptyState text={ui.historyNoMatch} />
      ) : (
        <TableFrame>
          <Table>
            <thead>
              <tr>
                <Th>{ui.colDate}</Th>
                <Th>{ui.colEmail}</Th>
                <Th>{ui.colProject}</Th>
                <Th>{ui.colUnit}</Th>
                <Th>{ui.colLanguage}</Th>
                <Th>{ui.historyBy}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className={ROW}>
                  <Td>{formatWhen(row.sentAt)}</Td>
                  <Td>
                    <span className="break-all text-petrol">{row.to}</span>
                  </Td>
                  <Td>{row.projectName || ui.noProject}</Td>
                  <Td>{row.planName ?? ui.noUnit}</Td>
                  <Td>
                    {row.locale in localeMeta
                      ? localeMeta[row.locale as Locale].label
                      : row.locale}
                  </Td>
                  <Td>
                    <span className="text-[0.74rem] text-petrol/70">
                      {row.sentByEmail ?? ui.never}
                    </span>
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
