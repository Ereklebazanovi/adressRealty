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

type Sheet = {
  name: string;
  /** The first row is the header: bold, and frozen when scrolling. */
  rows: Cell[][];
  /** Column widths in characters, by position. */
  widths?: number[];
  /**
   * Columns, by position, formatted as Text - so what a person later types
   * there stays what they typed. Excel otherwise turns an apartment number
   * such as "7-02" into the 2nd of July, silently (measured 2026-09-27).
   */
  textColumns?: number[];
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

/** Cell formats in styles.xml: 0 default, 1 bold (the header), 2 Text. */
function cellXml(value: Cell, ref: string, format: 0 | 1 | 2): string {
  const style = format ? ` s="${format}"` : "";
  if (value === null || value === "") return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? `<c r="${ref}"${style}><v>${value}</v></c>` : "";
  }
  // `preserve`, or Excel trims a value's leading and trailing spaces.
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
}

function sheetXml(sheet: Sheet): string {
  const text = new Set(sheet.textColumns ?? []);
  const length = Math.max(sheet.widths?.length ?? 0, ...[...text].map((i) => i + 1));
  const cols = Array.from({ length }, (_, i) => {
    const width = sheet.widths?.[i];
    if (width === undefined && !text.has(i)) return "";
    // A column's own style is what Excel gives a cell typed into it later.
    return (
      `<col min="${i + 1}" max="${i + 1}"` +
      (width !== undefined ? ` width="${width}" customWidth="1"` : "") +
      (text.has(i) ? ' style="2"' : "") +
      "/>"
    );
  }).join("");
  const colsXml = cols ? `<cols>${cols}</cols>` : "";

  const rows = sheet.rows
    .map((row, r) => {
      const cells = row
        .map((value, c) => cellXml(value, `${columnName(c)}${r + 1}`, r === 0 ? 1 : text.has(c) ? 2 : 0))
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");

  // Element order is fixed by the schema: sheetViews, cols, sheetData.
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    "</sheetView></sheetViews>" +
    colsXml +
    `<sheetData>${rows}</sheetData>` +
    "</worksheet>"
  );
}

/** Sheet names: at most 31 characters, and none of `[]:*?/\`. */
function sheetName(name: string): string {
  return xml(name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet1");
}

function parts(sheet: Sheet): [string, string][] {
  return [
    [
      "[Content_Types].xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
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
        `<sheets><sheet name="${sheetName(sheet.name)}" sheetId="1" r:id="rId1"/></sheets>` +
        "</workbook>",
    ],
    [
      "xl/_rels/workbook.xml.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        "</Relationships>",
    ],
    [
      "xl/styles.xml",
      // Three cell formats: 0 is the default, 1 is bold for the header row,
      // 2 is Text (built-in number format 49, "@") for `textColumns`.
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
        "</styleSheet>",
    ],
    ["xl/worksheets/sheet1.xml", sheetXml(sheet)],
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
  return zip(parts(sheet));
}

export const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
