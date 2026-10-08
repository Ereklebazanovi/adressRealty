import type { Localized } from "./i18n";
import type { Cell } from "./xlsx";

/**
 * Apartment availability - the "chessboard" - for one project
 * (`availability/{slug}`, 2026-09-27): every apartment by floor, with its
 * status, so a visitor sees what is left the way a developer's sales office
 * shows it.
 *
 * ## Why both direct edits and a spreadsheet
 *
 * A founder changes one sale on the board without downloading a workbook.
 * A new building or a developer's price list is hundreds of rows, though,
 * so the panel also hands out a template for bulk upload. The
 * columns are ours - floor, apartment number, layout, area, price, view,
 * status, and an optional block for developments of several buildings - and
 * the header row is matched by name in Georgian, English or Russian rather
 * than by position, so a column moved or a sheet exported from a developer's
 * own list still reads.
 *
 * ## Why every row is checked before anything is saved
 *
 * A board with a wrong status is worse than no board: "available" on a sold
 * apartment is a promise the office has to take back on the phone. So a
 * single bad row blocks the upload, and the panel lists each one - row,
 * column, what was there - for the broker to fix in the file. Direct edits
 * reuse this validator and check the row against the latest stored version.
 *
 * ## Separate from the project, on purpose
 *
 * Its own document rather than a field on `projects/{slug}`: the project
 * editor saves the whole project, and a board that one save could wipe - or
 * a status change that re-saved the project's copy - would couple two things
 * edited by different people at different speeds. Without a document the
 * project page is exactly what it was.
 *
 * Views are a closed set, like `Amenity`: a visitor filters by them, so they
 * must exist in five languages. The status is a closed set for the same
 * reason. Both are mirrored nowhere else - the rules check the document's
 * shape, not each apartment.
 */

export const UNIT_STATUSES = ["available", "reserved", "sold", "unavailable"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const UNIT_VIEWS = ["sea", "mountain", "city", "park", "lake", "yard"] as const;
export type UnitView = (typeof UNIT_VIEWS)[number];

export type AvailabilityUnit = {
  /** "" for a single-building project. */
  block: string;
  floor: number;
  /** As the developer numbers it: "12", "12A", "B-1203". */
  number: string;
  /** The layout's name as typed, matched to the project's plans by name. */
  plan: string;
  areaSqm: number;
  /** `null`: price on request. */
  priceUsd: number | null;
  views: UnitView[];
  status: UnitStatus;
};

export type Availability = {
  units: AvailabilityUnit[];
  /** ISO time of the last upload, shown so a visitor can judge freshness. */
  updatedAt: string | null;
};

export const AVAILABILITY_LIMITS = {
  units: 1500,
  block: 20,
  number: 20,
  plan: 60,
  floorMin: -5,
  floorMax: 200,
  areaSqm: 10000,
  priceUsd: 100_000_000,
} as const;

/* ------------------------------- vocabulary ------------------------------ */

/** Lower-case, trimmed, one space, units and currency signs dropped. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/m²|м²|м2|\$|₾/g, " ")
    .replace(/\b(m2|usd|gel)\b/g, " ")
    .replace(/[()[\].:№#*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ColumnKey = "block" | "floor" | "number" | "plan" | "area" | "price" | "view" | "status";

/**
 * The template's columns, in its order. `header` is what the template prints;
 * `aliases` are what the header row may say instead.
 */
export const AVAILABILITY_COLUMNS: {
  key: ColumnKey;
  header: string;
  required: boolean;
  width: number;
  aliases: string[];
}[] = [
  { key: "block", header: "ბლოკი / Block", required: false, width: 16, aliases: ["ბლოკი", "კორპუსი", "block", "building", "блок", "корпус", "blok"] },
  { key: "floor", header: "სართული / Floor", required: true, width: 18, aliases: ["სართული", "floor", "этаж", "kat", "mərtəbə"] },
  { key: "number", header: "ბინის ნომერი / Apartment No", required: true, width: 30, aliases: ["ბინის ნომერი", "ბინა", "ნომერი", "apartment no", "apartment", "unit", "number", "no", "номер квартиры", "квартира", "номер", "daire", "mənzil"] },
  { key: "plan", header: "გეგმარება / Layout", required: false, width: 28, aliases: ["გეგმარება", "ტიპი", "layout", "plan", "type", "планировка", "тип", "plan tipi"] },
  { key: "area", header: "ფართი მ² / Area m²", required: true, width: 22, aliases: ["ფართი", "ფართობი", "area", "size", "площадь", "alan", "sahə"] },
  { key: "price", header: "ფასი $ / Price USD", required: false, width: 22, aliases: ["ფასი", "price", "цена", "fiyat", "qiymət"] },
  { key: "view", header: "ხედი / View", required: false, width: 22, aliases: ["ხედი", "view", "вид", "manzara", "mənzərə"] },
  { key: "status", header: "სტატუსი / Status", required: true, width: 22, aliases: ["სტატუსი", "status", "статус", "durum", "vəziyyət"] },
];

/**
 * The template's columns that hold names, not quantities, by position -
 * formatted as Text in the file handed out, so Excel keeps "7-02" as typed
 * instead of turning it into a date.
 */
export const AVAILABILITY_TEXT_COLUMNS = AVAILABILITY_COLUMNS.flatMap((column, index) =>
  column.key === "block" || column.key === "number" || column.key === "plan" ? [index] : [],
);

const STATUS_WORDS: Record<UnitStatus, string[]> = {
  available: ["available", "free", "for sale", "თავისუფალი", "თავისუფალია", "იყიდება", "свободна", "свободно", "свободен", "в продаже", "müsait", "boş", "satışta"],
  reserved: ["reserved", "booked", "hold", "on hold", "დაჯავშნილი", "დაჯავშნილია", "ჯავშანი", "бронь", "забронирована", "забронировано", "резерв", "rezerve", "rezerv", "rezerv edilib"],
  sold: ["sold", "გაყიდული", "გაყიდულია", "продана", "продано", "продан", "satıldı", "satılıb"],
  // Not released for sale is no evidence of a sale. Keep this explicit text
  // separate from sold; colours and omitted rows still prove neither.
  unavailable: ["unavailable", "not available", "ხელმისაწვდომი არ არის", "მიუწვდომელი", "недоступно", "недоступна", "недоступен", "müsait değil", "satışa açık değil", "mövcud deyil"],
};

const VIEW_WORDS: Record<UnitView, string[]> = {
  sea: ["sea", "ზღვა", "ზღვის", "море", "моря", "deniz", "dəniz"],
  mountain: ["mountain", "mountains", "მთა", "მთის", "მთები", "горы", "гору", "гора", "dağ"],
  city: ["city", "ქალაქი", "ქალაქის", "город", "şehir", "şəhər"],
  park: ["park", "პარკი", "პარკის", "парк"],
  lake: ["lake", "ტბა", "ტბის", "озеро", "göl"],
  yard: ["yard", "courtyard", "ეზო", "ეზოს", "двор", "avlu", "həyət"],
};

/** Words a view cell may carry around the view itself: "Sea view", "ზღვის ხედი". */
const VIEW_FILLER = new Set(["view", "ხედი", "вид", "на", "во", "manzarası", "manzara", "mənzərəsi", "mənzərə"]);

/** The Georgian word the template and an export print for each value. */
export const STATUS_WORD_KA: Record<UnitStatus, string> = {
  available: "თავისუფალი",
  reserved: "დაჯავშნილი",
  sold: "გაყიდული",
  unavailable: "მიუწვდომელი",
};
export const VIEW_WORD_KA: Record<UnitView, string> = {
  sea: "ზღვა",
  mountain: "მთა",
  city: "ქალაქი",
  park: "პარკი",
  lake: "ტბა",
  yard: "ეზო",
};

function lookup<K extends string>(words: Record<K, string[]>, value: string): K | null {
  const wanted = normalize(value);
  for (const [key, list] of Object.entries(words) as [K, string[]][]) {
    if (list.some((word) => normalize(word) === wanted)) return key;
  }
  return null;
}

export function statusOf(value: string): UnitStatus | null {
  return lookup(STATUS_WORDS, value);
}

/** "Sea, city" / "ზღვა და ქალაქი" / "Вид на море" -> views; `null` if a part is unknown. */
export function viewsOf(value: string): UnitView[] | null {
  const views: UnitView[] = [];
  for (const part of value.split(/[,;/+&]|\sდა\s|\sand\s|\sи\s|\sve\s|\svə\s/i)) {
    const words = normalize(part)
      .split(" ")
      .filter((word) => word && !VIEW_FILLER.has(word));
    if (words.length === 0) continue;
    const view = lookup(VIEW_WORDS, words.join(" "));
    if (!view) return null;
    if (!views.includes(view)) views.push(view);
  }
  return views;
}

/* -------------------------------- numbers -------------------------------- */

/** 54.5, "54.5", "54,5", "125 000", "$125,000" -> a number; anything else `null`. */
function numberOf(value: Cell): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  let text = value.replace(/[\s$₾]|usd|m²|м²|m2|м2/gi, "");
  // A mixed European number must not become 1.25050 dollars: both thousands
  // conventions are accepted only when the separators form complete groups.
  if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) text = text.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d+,\d{1,2}$/.test(text)) text = text.replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

function textOf(value: Cell): string {
  if (value === null) return "";
  return typeof value === "number" ? String(value) : value.trim();
}

/* --------------------------------- sheet --------------------------------- */

export type ProblemCode =
  | "no-header"
  | "floor"
  | "number"
  | "area"
  | "price"
  | "status"
  | "view"
  | "block"
  | "plan"
  | "duplicate"
  | "too-many"
  | "empty"
  /** Excel turned what was typed into a date - "7-02" into the 2nd of July. */
  | "date";

export type SheetProblem = {
  /** The spreadsheet's own row number, 1-based, as Excel shows it. */
  row: number;
  column: ColumnKey | null;
  code: ProblemCode;
  /** What the cell held, to quote back. */
  value?: string;
  /** For a duplicate: the row it repeats. */
  firstRow?: number;
};

export type SheetResult = { units: AvailabilityUnit[]; problems: SheetProblem[] };

/** Which column holds which field, from a header row; `null` if it is not one. */
function headerOf(row: Cell[]): Partial<Record<ColumnKey, number>> | null {
  const found: Partial<Record<ColumnKey, number>> = {};
  row.forEach((cell, index) => {
    if (typeof cell !== "string") return;
    const parts = cell.split("/").map(normalize).filter(Boolean);
    for (const column of AVAILABILITY_COLUMNS) {
      if (found[column.key] !== undefined) continue;
      if (parts.some((part) => column.aliases.some((alias) => normalize(alias) === part))) {
        found[column.key] = index;
        return;
      }
    }
  });
  return Object.keys(found).length >= 3 ? found : null;
}

/**
 * Every apartment in a sheet, and every problem with it. The header is the
 * first of the top ten rows that names at least three known columns; blank
 * rows are skipped. The result is usable only when `problems` is empty.
 *
 * `dates` is `readXlsxSheet`'s set of cells Excel shows as dates ("row:col",
 * 0-based): a date where a name belongs is a name Excel rewrote on entry.
 */
export function parseAvailabilitySheet(rows: Cell[][], dates: ReadonlySet<string> = new Set()): SheetResult {
  const problems: SheetProblem[] = [];
  let headerAt = -1;
  let columns: Partial<Record<ColumnKey, number>> | null = null;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    columns = headerOf(rows[i] ?? []);
    if (columns) {
      headerAt = i;
      break;
    }
  }
  if (!columns) {
    return { units: [], problems: [{ row: 1, column: null, code: "no-header" }] };
  }
  for (const column of AVAILABILITY_COLUMNS) {
    if (column.required && columns[column.key] === undefined) {
      problems.push({ row: headerAt + 1, column: column.key, code: "no-header" });
    }
  }
  if (problems.length > 0) return { units: [], problems };

  const units: AvailabilityUnit[] = [];
  const seen = new Map<string, number>();
  const L = AVAILABILITY_LIMITS;

  for (let i = headerAt + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const cell = (key: ColumnKey): Cell => {
      const index = columns![key];
      return index === undefined ? null : (row[index] ?? null);
    };
    if (AVAILABILITY_COLUMNS.every((column) => textOf(cell(column.key)) === "")) continue;

    const line = i + 1;
    const problem = (column: ColumnKey, code: ProblemCode) =>
      problems.push({ row: line, column, code, value: textOf(cell(column)) });
    const before = problems.length;
    const isDate = (key: ColumnKey) => {
      const index = columns![key];
      return index !== undefined && dates.has(`${i}:${index}`);
    };

    if (units.length >= L.units) {
      problems.push({ row: line, column: null, code: "too-many" });
      break;
    }

    const block = textOf(cell("block"));
    if (isDate("block")) problem("block", "date");
    else if (block.length > L.block) problem("block", "block");

    const floor = numberOf(cell("floor"));
    if (floor === null || !Number.isInteger(floor) || floor < L.floorMin || floor > L.floorMax) {
      problem("floor", "floor");
    }

    const number = textOf(cell("number"));
    if (isDate("number")) problem("number", "date");
    else if (!number || number.length > L.number) problem("number", "number");

    const plan = textOf(cell("plan"));
    if (isDate("plan")) problem("plan", "date");
    else if (plan.length > L.plan) problem("plan", "plan");

    const area = numberOf(cell("area"));
    if (area === null || area <= 0 || area > L.areaSqm) problem("area", "area");

    // Blank, zero or a word ("on request") is no price; a number that is not
    // a plausible price is a mistake.
    const priceText = textOf(cell("price"));
    let price: number | null = null;
    if (priceText) {
      const parsed = numberOf(cell("price"));
      if (parsed === null) {
        if (/\d/.test(priceText)) problem("price", "price");
      } else if (parsed < 0 || parsed > L.priceUsd) {
        problem("price", "price");
      } else {
        price = parsed > 0 ? parsed : null;
      }
    }

    const viewText = textOf(cell("view"));
    const views = viewText ? viewsOf(viewText) : [];
    if (views === null) problem("view", "view");

    const statusText = textOf(cell("status"));
    const status = statusText ? statusOf(statusText) : null;
    if (!status) problem("status", "status");

    const key = `${block.toLowerCase()}\u0000${number.toLowerCase()}`;
    if (isDate("number")) {
      // Already named above; a date serial is no apartment to be a duplicate of.
    } else if (number && seen.has(key)) {
      problems.push({ row: line, column: "number", code: "duplicate", value: number, firstRow: seen.get(key) });
    } else if (number) {
      seen.set(key, line);
    }

    if (problems.length === before) {
      units.push({
        block,
        floor: floor!,
        number,
        plan,
        areaSqm: Math.round(area! * 100) / 100,
        priceUsd: price === null ? null : Math.round(price),
        views: views ?? [],
        status: status!,
      });
    }
  }

  if (units.length === 0 && problems.length === 0) {
    problems.push({ row: headerAt + 2, column: null, code: "empty" });
  }
  return { units, problems };
}

/**
 * The sheet a broker downloads: the header row, then the board as stored.
 * Useful when a developer sends many changes at once; a single status change
 * is made on the direct board instead.
 */
export function availabilityRows(units: readonly AvailabilityUnit[]): Cell[][] {
  return [
    AVAILABILITY_COLUMNS.map((column) => column.header),
    ...units.map((unit) => [
      unit.block || null,
      unit.floor,
      unit.number,
      unit.plan || null,
      unit.areaSqm,
      unit.priceUsd,
      unit.views.map((view) => VIEW_WORD_KA[view]).join(", ") || null,
      STATUS_WORD_KA[unit.status],
    ]),
  ];
}

/**
 * Whether two apartments are the same, field by field.
 *
 * Not `JSON.stringify(a) === JSON.stringify(b)`: that compares key ORDER
 * too, and Firestore hands a stored map back in its own order
 * (status, number, areaSqm, ...) while the parser builds block, floor,
 * number, ... So on the live board every comparison of stored against
 * parsed failed, and every direct edit and upload reported a conflict
 * (measured on tbilisi-boulevard, 2026-09-29).
 */
export function sameUnit(a: AvailabilityUnit, b: AvailabilityUnit): boolean {
  const canonical = (unit: AvailabilityUnit) =>
    JSON.stringify([unit.block, unit.floor, unit.number, unit.plan, unit.areaSqm, unit.priceUsd ?? null, [...unit.views], unit.status]);
  return canonical(a) === canonical(b);
}

export function sameUnits(a: readonly AvailabilityUnit[], b: readonly AvailabilityUnit[]): boolean {
  return a.length === b.length && a.every((unit, index) => sameUnit(unit, b[index]));
}

/**
 * A direct edit changes one apartment in the latest board, not the copy the
 * broker loaded minutes ago. The original row is the optimistic lock; another
 * broker's change to that apartment must be reviewed instead of overwritten.
 * Reuse the spreadsheet parser so the two editing paths enforce one format.
 */
export function replaceAvailabilityUnit(
  units: readonly AvailabilityUnit[],
  original: AvailabilityUnit,
  candidate: AvailabilityUnit,
): { units: AvailabilityUnit[]; error?: never } | { units?: never; error: "missing" | "changed" | "invalid" | "duplicate" } {
  const keyOf = (unit: AvailabilityUnit) => `${unit.block.trim().toLowerCase()}\u0000${unit.number.trim().toLowerCase()}`;
  const index = units.findIndex((unit) => keyOf(unit) === keyOf(original));
  if (index < 0) return { error: "missing" };
  if (!sameUnit(units[index], original)) return { error: "changed" };

  const parsed = parseAvailabilitySheet(availabilityRows([candidate]));
  if (parsed.problems.length > 0 || parsed.units.length !== 1) return { error: "invalid" };
  const next = parsed.units[0];
  if (units.some((unit, at) => at !== index && keyOf(unit) === keyOf(next))) {
    return { error: "duplicate" };
  }
  const updated = [...units];
  updated[index] = next;
  return { units: updated };
}

/** An upload is a replacement: omitted rows would disappear from the site. */
export function removedAvailabilityUnits(
  current: readonly AvailabilityUnit[],
  incoming: readonly AvailabilityUnit[],
): AvailabilityUnit[] {
  const keyOf = (unit: AvailabilityUnit) => `${unit.block.trim().toLowerCase()}\u0000${unit.number.trim().toLowerCase()}`;
  const next = new Set(incoming.map(keyOf));
  return current.filter((unit) => !next.has(keyOf(unit)));
}

/* -------------------------------- stored --------------------------------- */

function isStatus(value: unknown): value is UnitStatus {
  return typeof value === "string" && (UNIT_STATUSES as readonly string[]).includes(value);
}

function isView(value: unknown): value is UnitView {
  return typeof value === "string" && (UNIT_VIEWS as readonly string[]).includes(value);
}

/** One stored apartment, or `null` - dropped rather than breaking the board. */
function parseUnit(value: unknown): AvailabilityUnit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const L = AVAILABILITY_LIMITS;
  const number = typeof raw.number === "string" ? raw.number.trim().slice(0, L.number) : "";
  const floor = typeof raw.floor === "number" && Number.isInteger(raw.floor) ? raw.floor : null;
  const area = typeof raw.areaSqm === "number" && raw.areaSqm > 0 ? raw.areaSqm : null;
  if (!number || floor === null || floor < L.floorMin || floor > L.floorMax || area === null || !isStatus(raw.status)) {
    return null;
  }
  return {
    block: typeof raw.block === "string" ? raw.block.trim().slice(0, L.block) : "",
    floor,
    number,
    plan: typeof raw.plan === "string" ? raw.plan.trim().slice(0, L.plan) : "",
    areaSqm: area,
    priceUsd: typeof raw.priceUsd === "number" && raw.priceUsd > 0 ? raw.priceUsd : null,
    views: Array.isArray(raw.views) ? raw.views.filter(isView) : [],
    status: raw.status,
  };
}

/** The stored board, or `null` when there is none worth drawing. */
export function parseAvailability(data: unknown): Availability | null {
  if (!data || typeof data !== "object") return null;
  const raw = data as Record<string, unknown>;
  if (!Array.isArray(raw.units)) return null;
  const units = raw.units
    .slice(0, AVAILABILITY_LIMITS.units)
    .map(parseUnit)
    .filter((unit): unit is AvailabilityUnit => unit !== null);
  if (units.length === 0) return null;
  return { units, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null };
}

/* ---------------------------------- grid --------------------------------- */

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** The blocks, in natural order; `[""]` for a single-building project. */
export function blocksOf(units: readonly AvailabilityUnit[]): string[] {
  return [...new Set(units.map((unit) => unit.block))].sort(natural);
}

/** Top floor first, as a building is drawn; each floor's apartments in number order. */
export function floorsOf(
  units: readonly AvailabilityUnit[],
): { floor: number; units: AvailabilityUnit[] }[] {
  const byFloor = new Map<number, AvailabilityUnit[]>();
  for (const unit of units) byFloor.set(unit.floor, [...(byFloor.get(unit.floor) ?? []), unit]);
  return [...byFloor.entries()]
    .sort(([a], [b]) => b - a)
    .map(([floor, list]) => ({ floor, units: list.sort((a, b) => natural(a.number, b.number)) }));
}

export function countsOf(units: readonly AvailabilityUnit[]): Record<UnitStatus, number> & { total: number } {
  const counts = { available: 0, reserved: 0, sold: 0, unavailable: 0, total: units.length };
  for (const unit of units) counts[unit.status] += 1;
  return counts;
}

/** Match the cards' curated bedroom/area order rather than spreadsheet row
 * order. Unknown groups follow by minimum area, never by a guessed typology. */
export function plansOf(units: readonly AvailabilityUnit[], plans: readonly { name: Localized; boardPlan?: string }[] = []): string[] {
  const seen: string[] = [];
  for (const unit of units) if (unit.plan && !seen.includes(unit.plan)) seen.push(unit.plan);
  const area = (name: string) => Math.min(...units.filter(u => u.plan === name).map(u => u.areaSqm));
  return seen.sort((a, b) => {
    const ai = planIndexOf(a, plans), bi = planIndexOf(b, plans);
    return (ai < 0 ? plans.length : ai) - (bi < 0 ? plans.length : bi) || area(a) - area(b) || natural(a, b);
  });
}

/**
 * The project's floor plan an apartment's layout names, if any - matched in
 * any of the five languages, so "1+1" on the board finds the plan whose
 * Georgian name is "1+1" and whose English name is "One bedroom".
 */
export function planIndexOf(plan: string, plans: readonly { name: Localized; boardPlan?: string }[]): number {
  const wanted = normalize(plan);
  if (!wanted) return -1;
  return plans.findIndex((entry) =>
    (entry.boardPlan && normalize(entry.boardPlan) === wanted) ||
    Object.values(entry.name).some((name) => typeof name === "string" && normalize(name) === wanted),
  );
}
