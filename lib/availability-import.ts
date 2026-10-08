import {
  AVAILABILITY_COLUMNS, AVAILABILITY_LIMITS, availabilityRows, countsOf,
  parseAvailabilitySheet, sameUnit, statusOf, viewsOf,
  type AvailabilityUnit, type ColumnKey, type UnitStatus, type UnitView,
} from "./availability";
import type { Cell } from "./xlsx";
import type { WorkbookSheet } from "./xlsx-read";

/**
 * A file reader proposes rows; it never saves them. This boundary also lets a
 * future PDF/AI reader enter the same review, without owning persistence.
 * Mappings belong to this upload only: a developer can change a column's
 * meaning without changing its heading. Ambiguity needs a person's choice.
 */
export type ImportKey = ColumnKey | "building" | "bedrooms";
export type SheetChoice = {
  enabled: boolean;
  headerRow: number;
  columns: Partial<Record<ImportKey, number>>;
  /**
   * What an empty status cell means. Starts as available (2026-09-29): a
   * developer's price list deletes sold apartments and marks reservations,
   * so blank is available in practice, and asking about it on every upload
   * buried the real questions under 288 identical errors. Not silent - the
   * review says so above the questions, and one select changes it.
   */
  blankStatus: UnitStatus | "";
  grouping: "layout" | "bedrooms" | "single" | "";
  defaultBlock: string;
  /** Explicitly excluded footer/example rows, zero based. */
  excludedRows: number[];
};
export type ImportIssue = { sheet: string; row: number; field: string; message: string; value?: string };
export type ProposedBoard = {
  units: AvailabilityUnit[];
  issues: ImportIssue[];
  warnings: ImportIssue[];
  sources: { sheet: string; row: number }[];
};

export const IMPORT_FIELDS: { key: ImportKey; label: string }[] = [
  { key: "number", label: "ბინის ნომერი" }, { key: "floor", label: "სართული" },
  { key: "area", label: "სრული ფართი (მ²)" }, { key: "price", label: "ბინის სრული ფასი ($)" },
  { key: "block", label: "ბლოკი" }, { key: "building", label: "შენობა" },
  { key: "plan", label: "გეგმარების სახელი" }, { key: "bedrooms", label: "საძინებლების რაოდენობა" },
  { key: "status", label: "სტატუსი" }, { key: "view", label: "ხედი" },
];

const norm = (text: string) => text.toLowerCase().replace(/m²|м²|მ²|\$|\b(?:m2|usd)\b/g, " ").replace(/[.#№():\[\]]/g, " ").replace(/\s+/g, " ").trim();
const text = (value: Cell | undefined) => value === null || value === undefined ? "" : String(value).trim();
const aliases: Record<ImportKey, string[]> = {
  number: ["apartment#", "# ap", "apt no", "unit no", "ბინის №", "daire no", "mənzil nömrəsi"],
  floor: [], block: ["block", "ბლოკი", "блок", "blok"],
  building: ["building", "biulding", "შენობა", "კორპუსი", "корпус", "bina"],
  area: ["total area", "მთლიანი ფართი", "საერთო ფართი", "общая площадь", "toplam alan", "ümumi sahə"],
  price: ["total price", "სრული ფასი", "ჯამური ფასი", "полная стоимость", "общая цена", "toplam fiyat", "ümumi qiymət"],
  plan: [], bedrooms: ["bedroom", "bedrooms", "bedroom #", "საძინებელი", "საძინებლები", "საძინებლების რაოდენობა", "спальни", "спален", "yatak odası", "yataq otağı"],
  status: [], view: [],
};

export function columnCandidates(header: Cell[], field: ImportKey): number[] {
  const words = [...aliases[field], ...(AVAILABILITY_COLUMNS.find(c => c.key === field)?.aliases ?? [])]
    .filter(word => field !== "block" || !aliases.building.includes(word));
  return header.flatMap((value, index) => {
    const label = norm(text(value));
    if (!label) return [];
    const matches = words.some(word => label.split("/").some(part => norm(part) === norm(word)));
    // Total price is distinct from price per m² and from a down-payment sum.
    return matches || (field === "price" && /total price|полная стоимость|სრული ფასი/.test(label)) ? [index] : [];
  });
}

export function chooseSheet(sheet: WorkbookSheet, sheetCount = 1): SheetChoice {
  let headerRow = 0, best = -1;
  for (let row = 0; row < Math.min(sheet.rows.length, 30); row++) {
    const score = IMPORT_FIELDS.filter(field => columnCandidates(sheet.rows[row] ?? [], field.key).length).length;
    if (score > best) { best = score; headerRow = row; }
  }
  const columns: SheetChoice["columns"] = {};
  for (const field of IMPORT_FIELDS) {
    const found = columnCandidates(sheet.rows[headerRow] ?? [], field.key);
    if (found.length === 1) columns[field.key] = found[0];
  }
  return {
    enabled: !sheet.hidden, headerRow, columns, blankStatus: "available",
    grouping: columns.plan !== undefined ? "layout" : columns.bedrooms !== undefined ? "bedrooms" : "",
    defaultBlock: columns.block === undefined && columns.building === undefined && sheetCount > 1 ? sheet.name : "",
    excludedRows: [],
  };
}

export function initialChoices(sheets: WorkbookSheet[]): SheetChoice[] {
  // Our own workbook has an instruction and example sheet. Recognise the
  // complete signature, not an arbitrary developer sheet called "Example".
  const own = sheets.length === 3 && sheets[0].name === "ბინები" && sheets[1].name === "ინსტრუქცია" && sheets[2].name === "მაგალითი (არ იტვირთება)";
  return sheets.map((sheet, index) => ({ ...chooseSheet(sheet, own ? 1 : sheets.length), ...(own ? { enabled: index === 0 } : {}) }));
}

function knownViews(value: string): UnitView[] {
  const exact = viewsOf(value);
  if (exact) return exact;
  const words = value.toLowerCase();
  const found = new Set<UnitView>();
  for (const part of value.split(/[,;/+&]|\sand\s|\sდა\s|\sи\s/i)) {
    for (const view of viewsOf(part) ?? []) found.add(view);
  }
  if (/\bsea\b|ზღვა/.test(words)) found.add("sea");
  if (/\bmountain/.test(words)) found.add("mountain");
  if (/aqua\s?park|water\s?park/.test(words)) found.add("park");
  if (/courtyard|\byard\b/.test(words)) found.add("yard");
  if (/shopping|business|\broad\b|\bcity\b/.test(words)) found.add("city");
  return [...found];
}

export const unitIdentity = (unit: Pick<AvailabilityUnit, "block" | "number">) => `${unit.block.trim().toLowerCase()}\u0000${unit.number.trim().toLowerCase()}`;
const status = (value: string) => norm(value) === "reserv" ? "reserved" : statusOf(value);

export function proposeWorkbook(sheets: WorkbookSheet[], choices: SheetChoice[]): ProposedBoard {
  const result: ProposedBoard = { units: [], issues: [], warnings: [], sources: [] };
  const seen = new Map<string, string>();
  sheets.forEach((sheet, index) => {
    const choice = choices[index];
    if (!choice?.enabled) return;
    const issue = (row: number, field: string, message: string, value = "") => result.issues.push({ sheet: sheet.name, row: row + 1, field, message, value });
    const warn = (row: number, field: string, message: string, value = "") => result.warnings.push({ sheet: sheet.name, row: row + 1, field, message, value });
    const before = result.issues.length;
    for (const field of ["number", "floor", "area", "price"] as const) {
      if (choice.columns[field] === undefined) issue(choice.headerRow, field, `აირჩიეთ სვეტი: ${IMPORT_FIELDS.find(f=>f.key===field)!.label}.`);
    }
    if (!choice.grouping) issue(choice.headerRow, "plan", "აირჩიეთ, როგორ დავაჯგუფოთ გეგმარებები.");
    if (choice.grouping === "layout" && (choice.columns.plan ?? -1) < 0) issue(choice.headerRow, "plan", "აირჩიეთ გეგმარების სახელის სვეტი.");
    if (choice.grouping === "bedrooms" && (choice.columns.bedrooms ?? -1) < 0) issue(choice.headerRow, "bedrooms", "აირჩიეთ საძინებლების სვეტი.");
    const used = Object.entries(choice.columns).filter(([field, column]) => column !== undefined && column >= 0 &&
      !(field === "plan" && choice.grouping !== "layout") && !(field === "bedrooms" && choice.grouping !== "bedrooms"));
    if (new Set(used.map(([, col])=>col)).size !== used.length) issue(choice.headerRow,"columns","ერთი სვეტი ორ სხვადასხვა მნიშვნელობას ვერ მიიღებს.");
    if (result.issues.length > before) return;

    sheet.rows.forEach((row, rowIndex) => {
      if (rowIndex <= choice.headerRow || choice.excludedRows.includes(rowIndex) || row.every(cell=>!text(cell))) return;
      const cell = (field: ImportKey): Cell => {
        const col = choice.columns[field];
        return col === undefined || col < 0 ? null : row[col] ?? null;
      };
      // Currency is not a formatting detail. The stored model is USD only.
      const priceHeader = text(sheet.rows[choice.headerRow]?.[choice.columns.price ?? -1]);
      if (/€|₾|\b(?:eur|gel|lari)\b|ევრო|ლარი/i.test(priceHeader + " " + text(cell("price")))) {
        issue(rowIndex,"price","ფასი დოლარში უნდა იყოს. სხვა ვალუტას ავტომატურად არ ვაკონვერტირებთ."); return;
      }
      const dates = used.filter(([, col])=>sheet.dates.has(`${rowIndex}:${col}`));
      if (dates.length) { for(const [field] of dates) issue(rowIndex,field,"უჯრა თარიღად არის შენახული. ფაილში გაასწორეთ ფორმატი და მნიშვნელობა."); return; }
      const errors = used.filter(([, col])=>/^#(?:REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|NULL!|FORMULA_NO_RESULT)$/.test(text(row[col])));
      if (errors.length) { for(const [field,col] of errors) issue(rowIndex,field,"ფორმულის შედეგი ვერ იკითხება. გახსენით Excel-ში, გადაანგარიშეთ და შეინახეთ.",text(row[col])); return; }
      let plan = text(cell("plan"));
      if (choice.grouping === "single") plan = "ბინები";
      if (choice.grouping === "bedrooms") {
        const count = Number(cell("bedrooms"));
        if (!text(cell("bedrooms")) || !Number.isInteger(count) || count < 0 || count > 20) { issue(rowIndex,"bedrooms","საძინებლების რაოდენობა უნდა იყოს მთელი რიცხვი (0 ნიშნავს სტუდიოს).",text(cell("bedrooms"))); return; }
        plan = count === 0 ? "სტუდიო" : `${count} საძინებელი`;
      }
      if (!plan) { issue(rowIndex,"plan","გეგმარების სახელი აკლია."); return; }
      let state: UnitStatus | null = null;
      const stated = text(cell("status"));
      if (stated) {
        state = status(stated);
        if (!state) { issue(rowIndex,"status","სტატუსი ვერ ამოვიცანი: ჩაწერეთ თავისუფალი, დაჯავშნილი, გაყიდული ან მიუწვდომელი.",stated); return; }
      } else if (choice.columns.status === undefined || choice.columns.status < 0) {
        // Some workbooks put RESERV in an unnamed notes column. Only exact
        // status words count; a phrase mentioning a reservation never does.
        const markers = [...new Set(row.flatMap((value, col) => used.some(([,n])=>n===col) ? [] : status(text(value)) ? [status(text(value))!] : []))];
        if (markers.length > 1) { issue(rowIndex,"status","ამ რიგში რამდენიმე ურთიერთსაწინააღმდეგო სტატუსია."); return; }
        state = markers[0] ?? null;
      }
      if (!state) state = choice.blankStatus || null;
      if (!state) { issue(rowIndex,"status","სტატუსი ცარიელია. ზემოთ აირჩიეთ, რას ნიშნავს ცარიელი სტატუსი."); return; }
      const price = cell("price");
      if (typeof price === "string" && /^#/.test(price)) { issue(rowIndex,"price","ფორმულის შედეგი არ იკითხება. გახსენით Excel-ში, გადაანგარიშეთ და შეინახეთ.",price); return; }
      const block = [text(cell("block")), text(cell("building"))].filter(Boolean).join("-") || choice.defaultBlock;
      const viewText = text(cell("view"));
      const views = knownViews(viewText);
      const mapped = [block,cell("floor"),cell("number"),plan,cell("area"),price,views.join(","),state];
      const parsed = parseAvailabilitySheet([AVAILABILITY_COLUMNS.map(c=>c.header),mapped]);
      for (const problem of parsed.problems) issue(rowIndex,problem.column ?? "row","მნიშვნელობა არასწორია ან აკლია. შეამოწმეთ არჩეული სვეტი და ეს რიგი.",problem.value);
      if (parsed.problems.length) return;
      const unit = parsed.units[0];
      const identity = unitIdentity(unit);
      if (seen.has(identity)) { issue(rowIndex,"number",`ბინა მეორდება: ${seen.get(identity)}.`,`${unit.block} ${unit.number}`); return; }
      seen.set(identity,`${sheet.name}, რიგი ${rowIndex+1}`);
      result.units.push(unit); result.sources.push({sheet:sheet.name,row:rowIndex+1});
      if (viewText && !views.length) warn(rowIndex,"view","ხედი ვერ ამოვიცანით და გამოვტოვეთ; გადაამოწმეთ.",viewText);
      if (sheet.colouredRows.has(rowIndex)) warn(rowIndex,"status","რიგი შეფერილია. ფერი სტატუსად არ გადაგვიქცევია; შეამოწმეთ.",`${unit.block} ${unit.number}`);
      if (unit.priceUsd === null) warn(rowIndex,"price","ფასი არ არის მითითებული: საიტზე იქნება „ფასი მოთხოვნით“.");
    });
  });
  if (!result.units.length && !result.issues.length) result.issues.push({sheet:"",row:0,field:"row",message:"აირჩიეთ ფურცელი, რომელშიც ბინებია."});
  if (result.units.length > AVAILABILITY_LIMITS.units) result.issues.push({sheet:"",row:0,field:"row",message:`ერთ პროექტში მაქსიმუმ ${AVAILABILITY_LIMITS.units} ბინა შეიძლება იყოს.`});
  if (new Set(result.units.map(u=>norm(u.plan))).size > 60) result.issues.push({sheet:"",row:0,field:"plan",message:"60-ზე მეტი გეგმარება გამოვიდა. შეამოწმეთ, გეგმარების ნაცვლად ბინის ნომერი ხომ არ აირჩიეთ."});
  result.units.forEach((unit,i)=> {
    if (result.units.some(other=>other.block===unit.block && other.plan!==unit.plan && Math.abs(other.areaSqm-unit.areaSqm)<0.6)) {
      result.warnings.push({...result.sources[i],field:"plan",message:"ამავე ბლოკში თითქმის იმავე ფართის ბინას სხვა გეგმარება აქვს. გადაამოწმეთ.",value:`${unit.block} ${unit.number}: ${unit.areaSqm} მ², ${unit.plan}`});
    }
  });
  return result;
}

export type BoardReviewScope = "all" | "incoming-blocks";
const blockIdentity = (block: string) => block.trim().toLowerCase();

/** A later draft package describes its own blocks, not sales in absent blocks. */
export function reviewBoard(current: readonly AvailabilityUnit[], incoming: readonly AvailabilityUnit[], scope: BoardReviewScope = "all") {
  const previous = new Map(current.map(unit=>[unitIdentity(unit),unit]));
  const next = new Set(incoming.map(unitIdentity));
  const blocks = new Set(incoming.map(unit=>blockIdentity(unit.block)));
  return {
    added: incoming.filter(unit=>!previous.has(unitIdentity(unit))),
    missing: current.filter(unit=>!next.has(unitIdentity(unit)) && (scope === "all" || blocks.has(blockIdentity(unit.block)))),
    changed: incoming.flatMap(unit=> {
      const before = previous.get(unitIdentity(unit));
      return before && !sameUnit(before,unit) ? [{before,after:unit}] : [];
    }),
    blocks: [...new Set(incoming.map(unit=>unit.block))].map(block=>({block,...countsOf(incoming.filter(unit=>unit.block===block))})),
  };
}

export function completeBoard(current: readonly AvailabilityUnit[], incoming: readonly AvailabilityUnit[], missing: "keep" | "sold", scope: BoardReviewScope = "all"): AvailabilityUnit[] {
  const absent = reviewBoard(current,incoming).missing;
  const reviewed = new Set(reviewBoard(current,incoming,scope).missing.map(unitIdentity));
  return [...incoming, ...absent.map(unit=>missing === "sold" && reviewed.has(unitIdentity(unit)) ? {...unit,status:"sold" as const} : unit)];
}

/** All writers use the same strict validator; defensive reads must not hide losses. */
export function validateProposedBoard(units: readonly AvailabilityUnit[]): boolean {
  if (!Array.isArray(units) || !units.length || units.length > AVAILABILITY_LIMITS.units) return false;
  try {
    const parsed = parseAvailabilitySheet(availabilityRows(units));
    return parsed.problems.length === 0 && parsed.units.length === units.length && parsed.units.every((unit,index)=>sameUnit(unit,units[index]));
  } catch { return false; }
}

/* ----------------------------- open questions ----------------------------- */

/**
 * The few decisions the office has to make, pulled out of the per-sheet
 * column editors and shown together above everything else. The first real
 * workbook produced 223 row errors that were three questions repeated; the
 * office should see the three questions.
 *
 * A question that is identical on several sheets (the same two price
 * headings on DA and DB) is asked once and answered for all of them.
 */
export type ColumnOption = { column: number; header: string; examples: string[]; note: string };
export type ImportQuestion =
  | { kind: "price"; sheets: number[]; options: { header: string; examples: string[]; note: string }[] }
  | { kind: "grouping"; sheet: number; bedrooms: ColumnOption[]; layouts: ColumnOption[] }
  | { kind: "column"; sheet: number; field: "number" | "floor" | "area" | "price" };

/**
 * Three filled values from the column, and - when only some rows have one -
 * how many. The first rows of a full-payment price column are blank (only
 * special offers carry it), and "blank, blank, blank" read as broken; "only
 * 20 of 31 apartments have it" says why it is not the main price.
 */
function examplesOf(sheet: WorkbookSheet, headerRow: number, column: number) {
  const rows = sheet.rows.slice(headerRow + 1).filter(row => row.some(cell => text(cell)));
  return rows.map(row => text(row[column])).filter(Boolean).slice(0, 3);
}

function noteOf(sheet: WorkbookSheet, headerRow: number, column: number) {
  const rows = sheet.rows.slice(headerRow + 1).filter(row => row.some(cell => text(cell)));
  const filled = rows.filter(row => text(row[column])).length;
  return filled < rows.length ? `მხოლოდ ${filled} ბინას აქვს ${rows.length}-დან` : "";
}

function usedColumns(choice: SheetChoice) {
  return new Set(Object.values(choice.columns).filter((column): column is number => column !== undefined && column >= 0));
}

/**
 * Columns that look like a bedroom count: small whole numbers (0-6) in most
 * rows, and not already taken by another field. This is how the first
 * workbook's second "Balcony" column - really the bedroom count - is offered
 * to the office instead of being hunted for.
 */
export function bedroomColumnsOf(sheet: WorkbookSheet, choice: SheetChoice): ColumnOption[] {
  const header = sheet.rows[choice.headerRow] ?? [];
  const body = sheet.rows.slice(choice.headerRow + 1, choice.headerRow + 41).filter(row => row.some(cell => text(cell)));
  const width = Math.max(header.length, ...body.map(row => row.length), 0);
  const taken = usedColumns(choice);
  const out: ColumnOption[] = [];
  for (let column = 0; column < width; column++) {
    if (taken.has(column) || !body.length) continue;
    const values = body.map(row => text(row[column])).filter(Boolean);
    if (values.length < body.length * 0.6) continue;
    const whole = values.every(value => /^\d+(?:\.0+)?$/.test(value) && Number(value) <= 6);
    if (!whole || new Set(values).size < 2) continue;
    out.push({ column, header: text(header[column]) || "უსათაურო სვეტი", examples: examplesOf(sheet, choice.headerRow, column), note: noteOf(sheet, choice.headerRow, column) });
  }
  // A heading that says bedrooms goes first.
  return out.sort((a, b) => Number(columnCandidates([b.header], "bedrooms").length) - Number(columnCandidates([a.header], "bedrooms").length));
}

export function openQuestions(sheets: WorkbookSheet[], choices: SheetChoice[]): ImportQuestion[] {
  const questions: ImportQuestion[] = [];
  const priceGroups = new Map<string, { sheets: number[]; options: { header: string; examples: string[]; note: string }[] }>();
  sheets.forEach((sheet, index) => {
    const choice = choices[index];
    if (!choice?.enabled) return;
    const header = sheet.rows[choice.headerRow] ?? [];
    for (const field of ["number", "floor", "area"] as const) {
      if (choice.columns[field] === undefined) questions.push({ kind: "column", sheet: index, field });
    }
    if (choice.columns.price === undefined) {
      const candidates = columnCandidates(header, "price");
      if (candidates.length > 1) {
        const labels = candidates.map(column => text(header[column]));
        const key = labels.map(label => norm(label)).join("|");
        const group = priceGroups.get(key) ?? { sheets: [], options: candidates.map(column => ({ header: text(header[column]), examples: examplesOf(sheet, choice.headerRow, column), note: noteOf(sheet, choice.headerRow, column) })) };
        group.sheets.push(index);
        priceGroups.set(key, group);
      } else {
        questions.push({ kind: "column", sheet: index, field: "price" });
      }
    }
    const needsGrouping = !choice.grouping ||
      (choice.grouping === "layout" && (choice.columns.plan ?? -1) < 0) ||
      (choice.grouping === "bedrooms" && (choice.columns.bedrooms ?? -1) < 0);
    if (needsGrouping) {
      const layouts = columnCandidates(header, "plan").map(column => ({ column, header: text(header[column]), examples: examplesOf(sheet, choice.headerRow, column), note: noteOf(sheet, choice.headerRow, column) }));
      questions.push({ kind: "grouping", sheet: index, bedrooms: bedroomColumnsOf(sheet, choice), layouts });
    }
  });
  for (const group of priceGroups.values()) questions.unshift({ kind: "price", ...group });
  return questions;
}

/** Answer a price question on every sheet it was asked for. */
export function answerPrice(sheets: WorkbookSheet[], choices: SheetChoice[], question: Extract<ImportQuestion, { kind: "price" }>, header: string): SheetChoice[] {
  return choices.map((choice, index) => {
    if (!question.sheets.includes(index)) return choice;
    const row = sheets[index].rows[choice.headerRow] ?? [];
    const column = row.findIndex(cell => norm(text(cell)) === norm(header));
    return column < 0 ? choice : { ...choice, columns: { ...choice.columns, price: column } };
  });
}

/** Row errors that say the same thing, counted once. */
export function groupIssues(issues: readonly ImportIssue[]) {
  const groups = new Map<string, { message: string; issues: ImportIssue[] }>();
  for (const issue of issues) {
    const group = groups.get(issue.message) ?? { message: issue.message, issues: [] };
    group.issues.push(issue);
    groups.set(issue.message, group);
  }
  return [...groups.values()].sort((a, b) => b.issues.length - a.issues.length);
}
