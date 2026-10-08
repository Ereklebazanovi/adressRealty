import {
  AVAILABILITY_COLUMNS,
  AVAILABILITY_TEXT_COLUMNS,
  STATUS_WORD_KA,
  UNIT_STATUSES,
  UNIT_VIEWS,
  VIEW_WORD_KA,
  availabilityRows,
  type AvailabilityUnit,
  type ColumnKey,
} from "@/lib/availability";
import { buildWorkbook, type Cell, type Sheet } from "@/lib/xlsx";
import { availabilityUi as ui } from "./copy";

/**
 * The workbook a broker downloads for one project's availability board.
 *
 * The first version was the header row alone, and the first person to
 * download it (2026-09-28) called it incomprehensible: narrow columns that
 * cut the headers off, and not a word about what goes where. So the file now
 * explains itself, in three sheets:
 *
 * 1. "ბინები" - the board, the only sheet an upload reads. Dropdowns where a
 *    cell takes one of a few words: status (strict), view and this project's
 *    layouts (suggestions - a view may be two, a layout may be new).
 * 2. "ინსტრუქცია" - the panel's own guide, and this project's layout names.
 * 3. "მაგალითი" - four filled rows in the same columns. A sheet of its own
 *    rather than rows in the first one, which would be uploaded as apartments
 *    the moment somebody forgot to delete them.
 */

const at = (key: ColumnKey) => AVAILABILITY_COLUMNS.findIndex((column) => column.key === key);

function boardSheet(name: string, rows: Cell[][], planNames: string[]): Sheet {
  return {
    name,
    rows,
    widths: AVAILABILITY_COLUMNS.map((column) => column.width),
    // Number, layout and block as Text, so Excel keeps "7-02" as typed.
    textColumns: AVAILABILITY_TEXT_COLUMNS,
    validations: [
      {
        column: at("status"),
        values: UNIT_STATUSES.map((status) => STATUS_WORD_KA[status]),
        strict: true,
        error: ui.statusListError,
      },
      { column: at("view"), values: UNIT_VIEWS.map((view) => VIEW_WORD_KA[view]), strict: false },
      { column: at("plan"), values: planNames, strict: false },
    ],
  };
}

/**
 * @param units the board as stored, or none for an empty template
 * @param planNames the project's layout names as the broker writes them (ka)
 */
export function availabilityWorkbook(units: readonly AvailabilityUnit[], planNames: string[]): Uint8Array {
  const guide: Cell[][] = [
    // In the wide column, not above the numbers: column A is five characters.
    [null, ui.guideTitle],
    ...[ui.sheetsNote, ...ui.guide, ui.statusHint, ui.viewHint].map((line, index): Cell[] => [
      `${index + 1}.`,
      line,
    ]),
  ];
  if (planNames.length > 0) guide.push([`${guide.length}.`, ui.plansHint(planNames.join(" · "))]);
  guide.push([`${guide.length}.`, ui.exampleNote]);

  const plan = (index: number) => planNames[index] ?? planNames[0] ?? ["1+1", "2+1", "სტუდიო"][index];
  const example = availabilityRows([
    { block: "A", floor: 3, number: "301", plan: plan(0), areaSqm: 54.5, priceUsd: 98000, views: ["sea"], status: "available" },
    { block: "A", floor: 3, number: "302", plan: plan(1), areaSqm: 78, priceUsd: null, views: ["sea", "city"], status: "reserved" },
    { block: "B", floor: 12, number: "12-05", plan: plan(2), areaSqm: 38, priceUsd: 64000, views: ["mountain"], status: "sold" },
    { block: "B", floor: 12, number: "12-06", plan: plan(0), areaSqm: 54.5, priceUsd: null, views: ["city"], status: "unavailable" },
  ]);

  return buildWorkbook([
    boardSheet(ui.sheetUnits, availabilityRows(units), planNames),
    // Both columns wrap, which also top-aligns them: the numbers then sit
    // beside the first line of their paragraph, not the last.
    { name: ui.sheetGuide, rows: guide, widths: [5, 100], wrapColumns: [0, 1], freezeHeader: false },
    boardSheet(ui.sheetExample, example, planNames),
  ]);
}
