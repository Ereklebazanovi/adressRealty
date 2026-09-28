/**
 * A one-sheet .xlsx, built by hand.
 *
 * The contract promised the requests "in Excel/CSV", and a CSV turned out to
 * be the wrong half of that sentence for this office. Excel splits a CSV on
 * the *regional* list separator, and Georgian Windows uses `;` - so a
 * comma-separated file double-clicked in the office opens as one column of
 * run-together text, while a semicolon one breaks on every English machine.
 * An .xlsx has no separator to guess, carries Georgian as Unicode without a
 * BOM trick, and opens the same in Excel, Google Sheets and Numbers.
 *
 * No library, because the format this needs is small: four XML parts in a
 * zip, stored rather than compressed. A spreadsheet package would be a
 * dependency the size of this file several hundred times over, for one
 * button. Verified 2026-09-25 by opening the output in Excel 16 and reading
 * it back: a Georgian sheet name, Georgian, Azerbaijani and Cyrillic text, a
 * two-line message, `<`, `&` and quotes, a number that sums, and a phone
 * number that stayed text.
 *
 * Strings are written inline (`t="inlineStr"`), which Excel accepts without
 * a shared-strings part. Numbers stay numbers so a column can be summed and
 * sorted; anything that only looks like one - a phone number - is passed in
 * as a string on purpose, or Excel would print it as 9.94501E+11.
 */

export type Cell = string | number | null;

/**
 * A dropdown on one column, from the second row down.
 *
 * `strict` refuses anything not on the list, with `error` as the message -
 * for a closed set, a status. Otherwise the list only suggests: for a cell
 * that may hold several values ("ზღვა, ქალაქი") or a name the list does not
 * know. Excel's inline lists cannot hold a comma or a quote inside a value
 * and stop at 255 characters, so such values are left out, and a list that
 * would still be too long is dropped rather than cut.
 */
export type ListValidation = {
  column: number;
  values: string[];
  strict: boolean;
  error?: string;
};

export type Sheet = {
  name: string;
  /** The first row is the header: bold, and frozen when scrolling unless `freezeHeader` is false. */
  rows: Cell[][];
  /** Column widths in characters, by position. */
  widths?: number[];
  /**
   * Columns, by position, formatted as Text - so what a person later types
   * there stays what they typed. Excel otherwise turns an apartment number
   * such as "7-02" into the 2nd of July, silently (measured 2026-09-27).
   */
  textColumns?: number[];
  /** Columns whose text wraps inside the cell, for a sheet of instructions. */
  wrapColumns?: number[];
  validations?: ListValidation[];
  freezeHeader?: boolean;
};

/* --------------------------------- XML ----------------------------------- */

// Control characters are not legal XML 1.0; a pasted message can carry one.
const ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

function xml(value: string): string {
  return value
    .replace(ILLEGAL, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 0 -> A, 25 -> Z, 26 -> AA. */
function columnName(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

/** Cell formats in styles.xml: 0 default, 1 bold (the header), 2 Text, 3 wrapped. */
type Format = 0 | 1 | 2 | 3;

function cellXml(value: Cell, ref: string, format: Format): string {
  const style = format ? ` s="${format}"` : "";
  if (value === null || value === "") return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? `<c r="${ref}"${style}><v>${value}</v></c>` : "";
  }
  // `preserve`, or Excel trims a value's leading and trailing spaces.
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}

/** How far down a dropdown reaches: a tower, with room to spare. */
const VALIDATION_ROWS = 2000;

function validationsXml(list: ListValidation[] | undefined): string {
  const items = (list ?? []).flatMap((validation) => {
    const values = validation.values.filter((value) => value && !/[,"]/.test(value));
    const inner = values.join(",");
    if (values.length === 0 || inner.length > 255) return [];
    const column = columnName(validation.column);
    return [
      `<dataValidation type="list" allowBlank="1" showErrorMessage="${validation.strict ? 1 : 0}"` +
        (validation.strict && validation.error ? ` error="${xml(validation.error.slice(0, 225))}"` : "") +
        ` sqref="${column}2:${column}${VALIDATION_ROWS}"><formula1>${xml(`"${inner}"`)}</formula1></dataValidation>`,
    ];
  });
  return items.length ? `<dataValidations count="${items.length}">${items.join("")}</dataValidations>` : "";
}

/**
 * A height for a row holding wrapped text, or nothing.
 *
 * Excel does not fit a row to wrapped text when it opens a file - measured
 * 2026-09-28, the instructions sheet showed two lines of each paragraph and
 * hid the rest - so the writer estimates the lines itself. A width unit is
 * one "0" of the default font and a Georgian letter is wider, hence 0.8
 * characters per unit; 16 points a line leaves room for its taller glyphs.
 */
function rowHeight(sheet: Sheet, row: Cell[], wrap: Set<number>): string {
  let lines = 1;
  row.forEach((value, c) => {
    if (!wrap.has(c) || typeof value !== "string") return;
    const perLine = Math.max(1, Math.floor((sheet.widths?.[c] ?? 10) * 0.8));
    lines = Math.max(lines, ...value.split("\n").map((part) => Math.ceil(part.length / perLine) || 1));
  });
  return lines > 1 ? ` ht="${lines * 16 + 2}" customHeight="1"` : "";
}

function sheetXml(sheet: Sheet): string {
  const text = new Set(sheet.textColumns ?? []);
  const wrap = new Set(sheet.wrapColumns ?? []);
  const styled = [...text, ...wrap];
  const length = Math.max(sheet.widths?.length ?? 0, ...styled.map((i) => i + 1));
  const cols = Array.from({ length }, (_, i) => {
    const width = sheet.widths?.[i];
    const style = text.has(i) ? 2 : wrap.has(i) ? 3 : 0;
    if (width === undefined && !style) return "";
    // A column's own style is what Excel gives a cell typed into it later.
    return (
      `<col min="${i + 1}" max="${i + 1}"` +
      (width !== undefined ? ` width="${width}" customWidth="1"` : "") +
      (style ? ` style="${style}"` : "") +
      "/>"
    );
  }).join("");
  const colsXml = cols ? `<cols>${cols}</cols>` : "";

  const rows = sheet.rows
    .map((row, r) => {
      const cells = row
        .map((value, c) =>
          cellXml(value, `${columnName(c)}${r + 1}`, r === 0 ? 1 : text.has(c) ? 2 : wrap.has(c) ? 3 : 0),
        )
        .join("");
      return `<row r="${r + 1}"${rowHeight(sheet, row, wrap)}>${cells}</row>`;
    })
    .join("");

  const pane =
    sheet.freezeHeader === false
      ? ""
      : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>';

  // Element order is fixed by the schema: sheetViews, cols, sheetData, and
  // dataValidations after it.
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>` +
    colsXml +
    `<sheetData>${rows}</sheetData>` +
    validationsXml(sheet.validations) +
    "</worksheet>"
  );
}

/** Sheet names: at most 31 characters, and none of `[]:*?/\`. */
function sheetName(name: string): string {
  return xml(name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet1");
}

function parts(sheets: Sheet[]): [string, string][] {
  const numbers = sheets.map((_, i) => i + 1);
  return [
    [
      "[Content_Types].xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        numbers
          .map(
            (n) =>
              `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join("") +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        "</Types>",
    ],
    [
      "_rels/.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>",
    ],
    [
      "xl/workbook.xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets>${sheets
          .map((sheet, i) => `<sheet name="${sheetName(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
          .join("")}</sheets>` +
        "</workbook>",
    ],
    [
      "xl/_rels/workbook.xml.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        numbers
          .map(
            (n) =>
              `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`,
          )
          .join("") +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        "</Relationships>",
    ],
    [
      "xl/styles.xml",
      // Four cell formats: 0 is the default, 1 is bold for the header row,
      // 2 is Text (built-in number format 49, "@") for `textColumns`, 3 wraps
      // and top-aligns for `wrapColumns`.
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs>' +
        "</styleSheet>",
    ],
    ...sheets.map((sheet, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet)]),
  ];
}

/* --------------------------------- zip ----------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Stored (method 0) zip. Every name here is ASCII, so no UTF-8 name flag. */
function zip(files: [string, string][]): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const [name, content] of files) {
    const nameBytes = encoder.encode(name);
    const data = encoder.encode(content);
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(12, 0x21, true); // date: 1980-01-01, a fixed stamp
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(10, 0, true); // stored
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }

  const centralSize = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + end.length);
  let at = 0;
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** The workbook's bytes, ready for a `Blob`. */
export function buildXlsx(sheet: Sheet): Uint8Array {
  return buildWorkbook([sheet]);
}

/**
 * Several sheets in one file. The first is the one a reader of the file -
 * `lib/xlsx-read.ts` - takes; the others are for the person holding it.
 */
export function buildWorkbook(sheets: Sheet[]): Uint8Array {
  return zip(parts(sheets));
}

export const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
