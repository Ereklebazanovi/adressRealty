import type { LeadRow } from "@/lib/firebase/leads-admin";
import { buildXlsx, XLSX_MIME, type Cell } from "@/lib/xlsx";
import {
  BUDGET_LABELS,
  PREFERRED_CHANNEL_LABELS,
  PURPOSE_LABELS,
  STATUS_META,
  localeLabel,
  placementLabel,
  unitLabel,
} from "./copy";

/**
 * The requests as a spreadsheet: every column a broker reads in the table,
 * flattened one fact per column so the office can sort and filter in Excel.
 *
 * Same labels as the table - `STATUS_META`, `placementLabel` - so a status
 * that reads "შეხვედრა" in the panel reads the same in the file, and a
 * placement is never the raw `tour_booking`.
 */

/*
 * The visitor's three answers sit right after the phone, as they do in the
 * table: they say how to use the number and whether to use it first.
 *
 * Exported with `rowOf` for `tests/requests-export.test.ts`, which holds the
 * two to the same length - a column added to one and not the other shifts
 * every value after it under the wrong header, silently.
 */
export const COLUMNS: { header: string; width: number }[] = [
  { header: "თარიღი", width: 17 },
  { header: "სტატუსი", width: 15 },
  { header: "სახელი", width: 22 },
  { header: "ტელეფონი", width: 17 },
  { header: "ბროკერი", width: 18 },
  { header: "დაკავშირება", width: 13 },
  { header: "მიზანი", width: 14 },
  { header: "ბიუჯეტი", width: 12 },
  { header: "ელ. ფოსტა", width: 26 },
  { header: "თანხმობა", width: 10 },
  { header: "ენა", width: 6 },
  { header: "საიდან", width: 20 },
  { header: "ტურის პაკეტი", width: 22 },
  { header: "პროექტი", width: 24 },
  { header: "ლოკაცია", width: 16 },
  { header: "ბინა", width: 22 },
  { header: "ფართი (მ²)", width: 11 },
  { header: "ფასი (USD)", width: 12 },
  { header: "წერილი", width: 50 },
  { header: "ქვეყანა", width: 9 },
  { header: "გვერდი", width: 36 },
];

/**
 * "2026-09-24 21:05", Tbilisi time. Year first so the column sorts as text
 * too, and the office's clock rather than UTC, like the email alert.
 */
const stamp = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tbilisi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Stored as digits with the country code (see `LeadInput.phone`); written
 * with its `+` so it reads as a number to dial, and as a string, so Excel
 * does not turn it into 9.94501E+11. An older lead typed with its own `+`
 * keeps it.
 */
const phoneCell = (phone: string | null) =>
  phone ? (phone.startsWith("+") ? phone : `+${phone}`) : null;

export function rowOf(lead: LeadRow): Cell[] {
  return [
    lead.createdAt ? stamp.format(lead.createdAt) : null,
    STATUS_META[lead.status].label,
    lead.contactName,
    phoneCell(lead.phone),
    lead.broker?.name ?? null,
    lead.preferredChannel ? PREFERRED_CHANNEL_LABELS[lead.preferredChannel] : null,
    lead.purpose ? PURPOSE_LABELS[lead.purpose] : null,
    lead.budget ? BUDGET_LABELS[lead.budget] : null,
    lead.email,
    // Only meaningful beside an address: a tick with nothing to consent to.
    lead.email ? (lead.consent ? "კი" : "არა") : null,
    localeLabel(lead.locale),
    placementLabel(lead.placement),
    lead.tourPackage?.name ?? null,
    lead.project?.name ?? null,
    lead.project?.location || null,
    lead.unit ? unitLabel(lead.unit.name) : null,
    lead.unit?.areaSqm || null,
    lead.unit?.priceFromUsd || null,
    lead.message,
    lead.country,
    lead.path || null,
  ];
}

/** Build the workbook and hand it to the browser as a download. */
export function downloadRequests(leads: LeadRow[]) {
  const bytes = buildXlsx({
    name: "მოთხოვნები",
    widths: COLUMNS.map((column) => column.width),
    rows: [COLUMNS.map((column) => column.header), ...leads.map(rowOf)],
  });

  const today = stamp.format(new Date()).slice(0, 10);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `address-realty-requests-${today}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick, not at once: some browsers start the download
  // asynchronously and a revoked URL arrives as an empty file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
