import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crc32, deflateRawSync } from "node:zlib";
import {
  AVAILABILITY_COLUMNS,
  AVAILABILITY_TEXT_COLUMNS,
  availabilityRows,
  blocksOf,
  countsOf,
  floorsOf,
  parseAvailability,
  parseAvailabilitySheet,
  planIndexOf,
  removedAvailabilityUnits,
  replaceAvailabilityUnit,
  sameUnit,
  sameUnits,
  statusOf,
  viewsOf,
  type AvailabilityUnit,
} from "@/lib/availability";
import { availabilityWorkbook } from "@/components/admin/availability-template";
import { buildXlsx, type Cell } from "@/lib/xlsx";
import { readXlsx, readXlsxSheet, XlsxError } from "@/lib/xlsx-read";

/** A zip whose entries are deflated, as Excel and Google Sheets save them. */
function deflatedZip(files: [string, string][]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of files) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(content);
    const data = deflateRawSync(raw);
    const crc = crc32(raw);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);
    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBytes.copy(central, 46);
    locals.push(local, data);
    centrals.push(central);
    offset += local.length + data.length;
  }
  const size = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, ...centrals, end]));
}

const header = AVAILABILITY_COLUMNS.map((column) => column.header);

describe("readXlsx", () => {
  it("reads back what lib/xlsx.ts writes", async () => {
    const rows: Cell[][] = [header, ["A", 3, "301", "1+1", 54.5, 98000, "ზღვა", "თავისუფალი"]];
    const read = await readXlsx(buildXlsx({ name: "ბინები", rows }));
    assert.deepEqual(read, rows);
  });

  it("reads a deflated workbook with shared strings, rich text and gaps", async () => {
    const sheet =
      '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>' +
      '<row r="3"><c r="A3"><v>7</v></c><c r="B3" s="2"/><c r="C3" t="s"><v>2</v></c><c r="D3" t="str"><f>X</f><v>a &amp; b</v></c></row>' +
      "</sheetData></worksheet>";
    const shared =
      "<sst><si><t>სართული</t></si><si><r><t>Apart</t></r><r><rPr/><t xml:space=\"preserve\">ment </t></r><rPh><t>x</t></rPh></si>" +
      "<si><t>  Sea view  </t></si></sst>";
    const workbook = '<workbook><sheets><sheet name="Units" sheetId="1" r:id="rId5"/></sheets></workbook>';
    const links = '<Relationships><Relationship Id="rId5" Target="worksheets/data.xml"/></Relationships>';
    const bytes = deflatedZip([
      ["xl/workbook.xml", workbook],
      ["xl/_rels/workbook.xml.rels", links],
      ["xl/sharedStrings.xml", shared],
      ["xl/worksheets/data.xml", sheet],
    ]);
    assert.deepEqual(await readXlsx(bytes), [
      ["სართული", "Apartment"],
      [],
      [7, null, "Sea view", "a & b"],
    ]);
  });

  it("refuses what is not an xlsx", async () => {
    await assert.rejects(readXlsx(new TextEncoder().encode("floor;number")), XlsxError);
  });
});

describe("parseAvailabilitySheet", () => {
  it("reads the template's rows", () => {
    const { units, problems } = parseAvailabilitySheet([
      header,
      [null, 5, 501, "Studio", "32,5", "$64,000", "Sea view, City", "Available"],
      ["", 5, "502", "", 41, null, null, "გაყიდული"],
    ]);
    assert.deepEqual(problems, []);
    assert.deepEqual(units[0], {
      block: "",
      floor: 5,
      number: "501",
      plan: "Studio",
      areaSqm: 32.5,
      priceUsd: 64000,
      views: ["sea", "city"],
      status: "available",
    });
    assert.equal(units[1].priceUsd, null);
    assert.equal(units[1].status, "sold");
  });

  it("finds the columns by name, in any order and language, below a title row", () => {
    const { units, problems } = parseAvailabilitySheet([
      ["Next Address Batumi - price list"],
      ["Статус", "Этаж", "Номер", "Площадь"],
      ["Бронь", 12, "12A", 60],
    ]);
    assert.deepEqual(problems, []);
    assert.equal(units[0].status, "reserved");
    assert.equal(units[0].number, "12A");
  });

  it("names every bad row, column and value", () => {
    const { units, problems } = parseAvailabilitySheet([
      header,
      [null, "fifth", "7", null, 40, null, null, "available"],
      [null, 2, "", null, -3, "12abc", "garden", "maybe"],
      [null, 3, "1", null, 40, null, null, "sold"],
      [null, 4, "1", null, 40, null, null, "sold"],
    ]);
    assert.equal(units.length, 1);
    const codes = problems.map((problem) => `${problem.row}:${problem.code}`);
    assert.deepEqual(codes, ["2:floor", "3:number", "3:area", "3:price", "3:view", "3:status", "5:duplicate"]);
    assert.equal(problems.find((p) => p.code === "status")?.value, "maybe");
    assert.equal(problems.find((p) => p.code === "duplicate")?.firstRow, 4);
  });

  it("says which required column is missing", () => {
    const { problems } = parseAvailabilitySheet([["სართული", "ბინა", "ფართი"], [1, "1", 40]]);
    assert.deepEqual(problems, [{ row: 1, column: "status", code: "no-header" }]);
  });

  it("treats the same number in two blocks as two apartments", () => {
    const { units, problems } = parseAvailabilitySheet([
      header,
      ["A", 1, "101", null, 40, null, null, "available"],
      ["B", 1, "101", null, 40, null, null, "available"],
    ]);
    assert.deepEqual(problems, []);
    assert.deepEqual(blocksOf(units), ["A", "B"]);
  });

  it("round-trips through the downloadable sheet", () => {
    const units: AvailabilityUnit[] = [
      { block: "", floor: 2, number: "21", plan: "1+1", areaSqm: 45, priceUsd: 70000, views: ["sea", "mountain"], status: "reserved" },
    ];
    assert.deepEqual(parseAvailabilitySheet(availabilityRows(units)).units, units);
  });
});

describe("vocabulary", () => {
  it("knows the statuses in the office's languages", () => {
    assert.equal(statusOf("თავისუფალია"), "available");
    assert.equal(statusOf("  SOLD "), "sold");
    assert.equal(statusOf("Забронирована"), "reserved");
    assert.equal(statusOf("soon"), null);
  });

  it("reads a view cell however it is phrased", () => {
    assert.deepEqual(viewsOf("ზღვის ხედი და ქალაქი"), ["sea", "city"]);
    assert.deepEqual(viewsOf("Вид на море"), ["sea"]);
    assert.equal(viewsOf("garden"), null);
  });
});

describe("the stored board", () => {
  it("drops an unusable apartment instead of the board", () => {
    const board = parseAvailability({
      units: [
        { floor: 1, number: "1", areaSqm: 40, status: "available", views: ["sea", "moon"] },
        { floor: 1.5, number: "2", areaSqm: 40, status: "available" },
        { floor: 1, number: "3", areaSqm: 40, status: "gone" },
      ],
      updatedAt: "2026-09-27T10:00:00Z",
    });
    assert.equal(board?.units.length, 1);
    assert.deepEqual(board?.units[0].views, ["sea"]);
  });

  it("is no board when nothing on it is usable", () => {
    assert.equal(parseAvailability({ units: [] }), null);
    assert.equal(parseAvailability(null), null);
  });
});

describe("direct edits and replacement uploads", () => {
  const first: AvailabilityUnit = {
    block: "A", floor: 2, number: "201", plan: "Studio", areaSqm: 40,
    priceUsd: 80000, views: ["city"], status: "available",
  };
  const second: AvailabilityUnit = { ...first, number: "202", priceUsd: 90000 };

  it("changes one apartment while preserving every other row", () => {
    const result = replaceAvailabilityUnit([first, second], first, { ...first, status: "sold", priceUsd: 81000 });
    assert.deepEqual(result.units, [{ ...first, status: "sold", priceUsd: 81000 }, second]);
  });

  it("refuses an edit to a row that changed after loading", () => {
    const result = replaceAvailabilityUnit([{ ...first, priceUsd: 82000 }, second], first, { ...first, status: "sold" });
    assert.equal(result.error, "changed");
  });

  it("refuses duplicate numbers and invalid values", () => {
    assert.equal(replaceAvailabilityUnit([first, second], first, { ...first, number: "202" }).error, "duplicate");
    assert.equal(replaceAvailabilityUnit([first, second], first, { ...first, areaSqm: -1 }).error, "invalid");
  });

  it("identifies rows an uploaded workbook would erase, across blocks", () => {
    const otherBlock = { ...first, block: "B" };
    assert.deepEqual(removedAvailabilityUnits([first, second, otherBlock], [first, otherBlock]), [second]);
  });
});

describe("the grid", () => {
  const at = (floor: number, number: string, status: AvailabilityUnit["status"] = "available"): AvailabilityUnit => ({
    block: "",
    floor,
    number,
    plan: "",
    areaSqm: 40,
    priceUsd: null,
    views: [],
    status,
  });

  it("draws the top floor first and numbers in natural order", () => {
    const floors = floorsOf([at(1, "10"), at(2, "21"), at(1, "9"), at(1, "11")]);
    assert.deepEqual(floors.map((f) => f.floor), [2, 1]);
    assert.deepEqual(floors[1].units.map((u) => u.number), ["9", "10", "11"]);
  });

  it("counts by status", () => {
    assert.deepEqual(countsOf([at(1, "1"), at(1, "2", "sold"), at(1, "3", "reserved")]), {
      available: 1,
      reserved: 1,
      sold: 1,
      unavailable: 0,
      total: 3,
    });
  });

  it("matches a layout to a floor plan in any language", () => {
    const plans = [
      { name: { az: "", tr: "", en: "Studio", ka: "სტუდიო", ru: "" } },
      { name: { az: "", tr: "", en: "One bedroom", ka: "1+1", ru: "" } },
    ];
    assert.equal(planIndexOf("1+1", plans), 1);
    assert.equal(planIndexOf(" studio ", plans), 0);
    assert.equal(planIndexOf("Penthouse", plans), -1);
  });
});

/*
 * Files saved by Excel 16 itself (2026-09-27), not by this repo's writer:
 * shared strings, deflated parts, a formula, a "$" number format - and the
 * trap. `excel16-date-trap.xlsx` is the plain template with "7-02" typed as
 * an apartment number, which Excel stored as the date 2026-07-02.
 * `excel16-text-template.xlsx` is the panel's template with its Text
 * columns, where the same "7-02" and "2-1" stayed what was typed.
 */
describe("real Excel files", () => {
  const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

  it("reads what Excel saves, and names the cell it turned into a date", async () => {
    const sheet = await readXlsxSheet(fixture("excel16-date-trap.xlsx"));
    assert.equal(sheet.rows[0][1], "სართული / Floor");
    const { units, problems } = parseAvailabilitySheet(sheet.rows, sheet.dates);
    assert.deepEqual(
      problems.map((problem) => `${problem.row}:${problem.column}:${problem.code}`),
      ["3:number:date"],
    );
    assert.deepEqual(
      units.map((unit) => [unit.block, unit.floor, unit.number, unit.priceUsd, unit.status]),
      [
        ["A", 3, "301", 98000, "available"],
        ["", 8, "801", null, "sold"],
        // Floor 9 is the formula =B4+1; the price carries a "$" format.
        ["", 9, "901", 150000, "available"],
      ],
    );
  });

  it("keeps an apartment number as typed in the panel's template", async () => {
    const sheet = await readXlsxSheet(fixture("excel16-text-template.xlsx"));
    const { units, problems } = parseAvailabilitySheet(sheet.rows, sheet.dates);
    assert.deepEqual(problems, []);
    assert.equal(units[0].number, "7-02");
    assert.equal(units[0].plan, "2-1");
  });
});

describe("the template's Text columns", () => {
  it("formats number, layout and block as Text in the file handed out", async () => {
    const bytes = buildXlsx({ name: "t", rows: availabilityRows([]), textColumns: AVAILABILITY_TEXT_COLUMNS });
    const sheet = await readXlsxSheet(bytes);
    assert.equal(sheet.rows[0].length, AVAILABILITY_COLUMNS.length);
    assert.deepEqual(
      AVAILABILITY_TEXT_COLUMNS.map((index) => AVAILABILITY_COLUMNS[index].key),
      ["block", "number", "plan"],
    );
  });
});

describe("the downloaded workbook", () => {
  const plans = ["1+1 სრული რემონტით", "2+1 პანორამული მინით"];

  it("is read back from its first sheet only, so the example never uploads", async () => {
    const empty = await readXlsxSheet(availabilityWorkbook([], plans));
    const { units, problems } = parseAvailabilitySheet(empty.rows, empty.dates);
    assert.deepEqual(units, []);
    assert.deepEqual(problems.map((problem) => problem.code), ["empty"]);
  });

  it("carries the current board back unchanged", async () => {
    const board: AvailabilityUnit[] = [
      { block: "", floor: 4, number: "4-01", plan: plans[0], areaSqm: 68, priceUsd: 150000, views: ["city"], status: "available" },
    ];
    const sheet = await readXlsxSheet(availabilityWorkbook(board, plans));
    assert.deepEqual(parseAvailabilitySheet(sheet.rows, sheet.dates).units, board);
  });
});

/*
 * Firestore returns a stored map in its own key order - measured on the live
 * board: status, number, areaSqm, priceUsd, views, plan, block, floor. The
 * first direct editor compared stored and parsed rows with JSON.stringify and
 * so reported a conflict on every save. Identity is the fields, not the order.
 */
describe("comparing stored and parsed apartments", () => {
  const parsed = { block: "D-A", floor: 2, number: "211", plan: "სტუდიო", areaSqm: 41.5, priceUsd: 72940, views: ["sea" as const, "yard" as const], status: "available" as const };
  const asFirestoreReturnsIt = { status: "available" as const, number: "211", areaSqm: 41.5, priceUsd: 72940, views: ["sea" as const, "yard" as const], plan: "სტუდიო", block: "D-A", floor: 2 };

  it("treats the same apartment in another key order as the same", () => {
    assert.equal(sameUnit(parsed, asFirestoreReturnsIt), true);
    assert.equal(sameUnits([parsed], [asFirestoreReturnsIt]), true);
  });

  it("still sees a real change", () => {
    assert.equal(sameUnit(parsed, { ...asFirestoreReturnsIt, status: "reserved" }), false);
    assert.equal(sameUnit(parsed, { ...asFirestoreReturnsIt, priceUsd: 7294 }), false);
    assert.equal(sameUnits([parsed], []), false);
  });

  it("lets a direct edit through when the stored row came back reordered", () => {
    const result = replaceAvailabilityUnit([asFirestoreReturnsIt], parsed, { ...parsed, status: "reserved" });
    assert.equal(result.error, undefined);
    assert.equal(result.units?.[0].status, "reserved");
  });
});
