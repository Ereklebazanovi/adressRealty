import type { Cell } from "./xlsx";

/**
 * The sheets of an .xlsx, as rows of cells - the reading half of
 * `lib/xlsx.ts`, for the availability upload (2026-09-27).
 *
 * No library, for the reason the writer has none: the part of the format a
 * broker's price list uses is small. What it has to cope with that the writer
 * never produces is what Excel, Google Sheets and Numbers actually save:
 * deflated zip entries (inflated by the platform's own `DecompressionStream`,
 * in the browser and in Node alike), shared strings, rich-text runs inside a
 * cell, formula results, and self-closing empty cells. Anything else - dates,
 * styles and merged labels - carries provenance rather than guessed meaning.
 *
 * Bounded, because the file comes from a person's disk: the zip is refused
 * past `MAX_XLSX_BYTES`, and inflating stops past `MAX_INFLATED_BYTES`, so a
 * crafted file cannot unpack into gigabytes in a broker's tab.
 */

export const MAX_XLSX_BYTES = 2 * 1024 * 1024;
const MAX_INFLATED_BYTES = 40 * 1024 * 1024;

export type XlsxErrorCode = "too-large" | "not-xlsx" | "no-sheet";

// A plain field rather than a constructor parameter property: Node's type
// stripping, which runs the tests, does not support the latter.
export class XlsxError extends Error {
  readonly code: XlsxErrorCode;
  constructor(code: XlsxErrorCode) {
    super(code);
    this.code = code;
  }
}

/* --------------------------------- zip ----------------------------------- */

type Entry = { name: string; method: number; size: number; offset: number };

function entries(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end-of-central-directory record: the last 22 bytes, unless a comment
  // follows it, so search backwards for its signature.
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new XlsxError("not-xlsx");

  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const out = new Map<string, Entry>();
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) {
      throw new XlsxError("not-xlsx");
    }
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    out.set(name, { name, method, size, offset });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return out;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_INFLATED_BYTES) {
      await reader.cancel();
      throw new XlsxError("too-large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

async function readEntry(bytes: Uint8Array, entry: Entry): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = entry.offset;
  if (at + 30 > bytes.length || view.getUint32(at, true) !== 0x04034b50) {
    throw new XlsxError("not-xlsx");
  }
  // The local header's own name and extra lengths, which may differ from the
  // central directory's.
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  const data = bytes.subarray(start, start + entry.size);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method === 8) return new TextDecoder().decode(await inflate(data));
  throw new XlsxError("not-xlsx");
}

/* --------------------------------- XML ----------------------------------- */

function unescape(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower === "amp") return "&";
    if (lower === "lt") return "<";
    if (lower === "gt") return ">";
    if (lower === "quot") return '"';
    if (lower === "apos") return "'";
    const code = lower.startsWith("#x") ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  });
}

/**
 * The text of a string item: every `<t>` in it, run after run, leaving out
 * the phonetic guides (`<rPh>`) Excel stores beside East Asian text.
 */
function textOf(item: string): string {
  const plain = item.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (const match of plain.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)) {
    out += unescape(match[1] ?? "");
  }
  return out;
}

function attribute(attributes: string, name: string): string | null {
  const match = attributes.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? match[1] : null;
}

/** "AB12" -> column 27 (0-based), row 11 (0-based). */
function position(ref: string): { column: number; row: number } | null {
  const match = ref.match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  let column = 0;
  for (const letter of match[1]) column = column * 26 + (letter.charCodeAt(0) - 64);
  return { column: column - 1, row: Number(match[2]) - 1 };
}

/* --------------------------------- dates --------------------------------- */

/**
 * Which cell formats (`s` on a cell, an index into `cellXfs`) show a date.
 *
 * Needed because Excel converts on entry: "7-02" typed into a General cell
 * is stored as 46205 with a date format, and read as a number it would pass
 * for apartment 46205 (measured 2026-09-27 in Excel 16). Knowing the cell is
 * a date lets the caller say so instead.
 */
function dateFormats(styles: string | null): Set<number> {
  const out = new Set<number>();
  if (!styles) return out;
  const custom = new Map<number, string>();
  for (const match of styles.matchAll(/<numFmt\b([^>]*?)\/?>/g)) {
    const id = Number(attribute(match[1], "numFmtId"));
    const code = unescape(attribute(match[1], "formatCode") ?? "");
    custom.set(id, code);
  }
  const isDate = (id: number) => {
    // Excel's built-in date and time formats, the East Asian ones included.
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) {
      return true;
    }
    const code = custom.get(id);
    if (!code) return false;
    // Quoted text, [colour] and [$-locale] blocks and escaped characters say
    // nothing about the format; what is left is a date if it has d, m or y.
    return /[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""));
  };
  const xfs = styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "";
  let index = 0;
  for (const match of xfs.matchAll(/<xf\b([^>]*?)(?:\/>|>)/g)) {
    if (isDate(Number(attribute(match[1], "numFmtId") ?? 0))) out.add(index);
    index += 1;
  }
  return out;
}

/* -------------------------------- reading -------------------------------- */

/** The path of the workbook's first sheet, from the workbook and its links. */
function firstSheetPath(workbook: string | null, links: string | null): string {
  const fallback = "xl/worksheets/sheet1.xml";
  if (!workbook || !links) return fallback;
  const sheet = workbook.match(/<sheet\b([^>]*)\/?>/);
  const id = sheet ? attribute(sheet[1], "r:id") : null;
  if (!id) return fallback;
  for (const match of links.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    if (attribute(match[1], "Id") !== id) continue;
    const target = attribute(match[1], "Target") ?? "";
    if (target.startsWith("/")) return target.slice(1);
    return `xl/${target.replace(/^\.\//, "")}`;
  }
  return fallback;
}

export type XlsxSheet = {
  rows: Cell[][];
  /** The cells Excel shows as a date, as "row:column", both 0-based. */
  dates: Set<string>;
};

export type WorkbookSheet = XlsxSheet & {
  name: string;
  hidden: boolean;
  /** A fill is a review hint, never a status. Conditional formatting is not interpreted. */
  colouredRows: Set<number>;
};

/** Just the rows - see `readXlsxSheet`. */
export async function readXlsx(bytes: Uint8Array): Promise<Cell[][]> {
  return (await readXlsxSheet(bytes)).rows;
}

/**
 * Every row of the first sheet, each as long as its last used cell, and which
 * of its cells hold a date. Strings are trimmed; an empty cell is `null`; a
 * number is a number, whatever format shows it.
 */
export async function readXlsxSheet(bytes: Uint8Array): Promise<XlsxSheet> {
  const [sheet] = await readXlsxWorkbook(bytes);
  return { rows: sheet.rows, dates: sheet.dates };
}

/** Read every sheet, including hidden ones, so the office chooses the scope. */
export async function readXlsxWorkbook(bytes: Uint8Array): Promise<WorkbookSheet[]> {
  if (bytes.length > MAX_XLSX_BYTES) throw new XlsxError("too-large");
  const files = entries(bytes);
  let inflated = 0;
  const read = async (name: string) => {
    const entry = files.get(name);
    if (!entry) return null;
    const result = await readEntry(bytes, entry);
    inflated += result.length;
    if (inflated > MAX_INFLATED_BYTES) throw new XlsxError("too-large");
    return result;
  };

  const workbook = await read("xl/workbook.xml");
  const links = await read("xl/_rels/workbook.xml.rels");
  const specs = [...(workbook ?? "").matchAll(/<sheet\b([^>]*)\/?>/g)].map((match) => ({
    name: unescape(attribute(match[1], "name") ?? "Sheet"),
    hidden: ["hidden", "veryHidden"].includes(attribute(match[1], "state") ?? ""),
    path: firstSheetPath(`<workbook><sheet ${match[1]}/></workbook>`, links),
  }));
  if (!specs.length) specs.push({ name: "Sheet1", hidden: false, path: "xl/worksheets/sheet1.xml" });
  if (specs.length > 50) throw new XlsxError("too-large");

  const sharedXml = await read("xl/sharedStrings.xml");
  const shared = sharedXml
    ? [...sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g)].map((match) => textOf(match[1] ?? ""))
    : [];

  const styles = await read("xl/styles.xml");
  const dateStyles = dateFormats(styles);
  const fills = [...(styles?.match(/<fills\b[^>]*>([\s\S]*?)<\/fills>/)?.[1] ?? "").matchAll(/<fill\b[^>]*>([\s\S]*?)<\/fill>/g)]
    .map((match) => /patternType="solid"/.test(match[1]) && !/rgb="(?:FF)?FFFFFF"|indexed="(?:64|65)"/.test(match[1]));
  const colourStyles = new Set([... (styles?.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "").matchAll(/<xf\b([^>]*?)(?:\/>|>)/g)]
    .flatMap((match, index) => fills[Number(attribute(match[1], "fillId"))] ? [index] : []));
  const result: WorkbookSheet[] = [];
  for (const spec of specs) {
    const sheet = await read(spec.path);
    if (sheet === null) throw new XlsxError("no-sheet");
    result.push({ ...parseSheet(sheet, shared, dateStyles, colourStyles), name: spec.name, hidden: spec.hidden });
  }
  return result;
}

function parseSheet(sheet: string, shared: string[], dateStyles: Set<number>, colourStyles: Set<number>): Omit<WorkbookSheet, "name" | "hidden"> {
  const dates = new Set<string>();
  const colouredRows = new Set<number>();
  const rows: Cell[][] = [];
  let rowIndex = -1;
  for (const rowMatch of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const declared = attribute(rowMatch[1], "r");
    rowIndex = declared ? Number(declared) - 1 : rowIndex + 1;
    if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex > 20000) throw new XlsxError("too-large");
    const row: Cell[] = [];
    let columnIndex = -1;
    for (const cell of (rowMatch[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attribute(cell[1], "r");
      const at = ref ? position(ref) : null;
      columnIndex = at ? at.column : columnIndex + 1;
      if (columnIndex > 255) throw new XlsxError("too-large");
      const type = attribute(cell[1], "t");
      const body = cell[2] ?? "";
      const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];

      let value: Cell = null;
      if (type === "s") value = raw !== undefined ? (shared[Number(raw)] ?? null) : null;
      else if (type === "inlineStr") value = textOf(body);
      else if (type === "str" || type === "e") value = raw !== undefined ? unescape(raw) : null;
      else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
      else if (raw !== undefined && raw.trim() !== "") {
        const number = Number(raw);
        value = Number.isFinite(number) ? number : unescape(raw);
      }
      if (/<f\b/.test(body) && (raw === undefined || raw === "")) value = "#FORMULA_NO_RESULT";
      if (type === "d") {
        value = raw ?? "#DATE";
        dates.add(`${rowIndex}:${columnIndex}`);
      }
      if (typeof value === "string") value = value.trim() || null;
      if (typeof value === "number" && dateStyles.has(Number(attribute(cell[1], "s") ?? 0))) {
        dates.add(`${rowIndex}:${columnIndex}`);
      }
      row[columnIndex] = value;
      if (value !== null && colourStyles.has(Number(attribute(cell[1], "s") ?? 0))) colouredRows.add(rowIndex);
    }
    rows[rowIndex] = Array.from(row, (value) => value ?? null);
  }
  // Only explicit merges carry labels down; never fill a blank price or status.
  for (const match of sheet.matchAll(/<mergeCell\b[^>]*ref="([A-Z]+\d+):([A-Z]+\d+)"/g)) {
    const start = position(match[1]), end = position(match[2]);
    if (!start || !end || end.row > 20000 || end.column > 255) throw new XlsxError("too-large");
    if (start.column !== end.column) continue;
    const value = rows[start.row]?.[start.column];
    if (typeof value !== "string") continue;
    for (let r = start.row + 1; r <= end.row; r++) {
      rows[r] ??= [];
      rows[r][start.column] = value;
      if (dates.has(`${start.row}:${start.column}`)) dates.add(`${r}:${start.column}`);
    }
  }
  return { rows: Array.from(rows, (row) => row ?? []), dates, colouredRows };
}
