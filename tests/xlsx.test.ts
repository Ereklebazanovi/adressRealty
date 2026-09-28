import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import { buildWorkbook, buildXlsx } from "@/lib/xlsx";

/**
 * Read back a stored zip the way a spreadsheet program would: from the
 * central directory at the end, then each local header it points to. The
 * CRC is checked against Node's own implementation, not the file's.
 */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50, "end of central directory");

  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map<string, string>();
  const decoder = new TextDecoder();

  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50, "central header");
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));

    assert.equal(view.getUint32(local, true), 0x04034b50, `local header of ${name}`);
    const start = local + 30 + view.getUint16(local + 26, true);
    const data = bytes.subarray(start, start + size);
    assert.equal(crc32(data), crc, `crc of ${name}`);

    files.set(name, decoder.decode(data));
    at += 46 + nameLength;
  }
  return files;
}

describe("buildXlsx", () => {
  const files = unzip(
    buildXlsx({
      name: "მოთხოვნები",
      widths: [18, 12],
      rows: [
        ["სახელი", "ფასი"],
        ['<b>"Əli" & co</b>', 142_000],
        ["+994501234567", null],
        ["bell\u0007here", ""],
      ],
    }),
  );
  const sheet = files.get("xl/worksheets/sheet1.xml") ?? "";

  it("contains every part a workbook needs", () => {
    assert.deepEqual(
      [...files.keys()].sort(),
      [
        "[Content_Types].xml",
        "_rels/.rels",
        "xl/_rels/workbook.xml.rels",
        "xl/styles.xml",
        "xl/workbook.xml",
        "xl/worksheets/sheet1.xml",
      ],
    );
  });

  it("keeps a Georgian sheet name", () => {
    assert.match(files.get("xl/workbook.xml") ?? "", /name="მოთხოვნები"/);
  });

  it("escapes markup in a cell", () => {
    assert.match(sheet, /&lt;b&gt;&quot;Əli&quot; &amp; co&lt;\/b&gt;/);
    assert.doesNotMatch(sheet, /<b>/);
  });

  it("writes numbers as numbers and a phone number as text", () => {
    assert.match(sheet, /<c r="B2"><v>142000<\/v><\/c>/);
    assert.match(sheet, /<c r="A3" t="inlineStr">.*\+994501234567/);
  });

  it("drops empty cells and control characters", () => {
    assert.doesNotMatch(sheet, /r="B3"/);
    assert.doesNotMatch(sheet, /r="B4"/);
    assert.match(sheet, /bellhere/);
  });

  it("styles the header row and freezes it", () => {
    assert.match(sheet, /<c r="A1" s="1" t="inlineStr">/);
    assert.match(sheet, /state="frozen"/);
  });

  it("names columns past Z the way Excel does", () => {
    const wide = unzip(buildXlsx({ name: "x", rows: [Array.from({ length: 28 }, (_, i) => i)] }));
    const xml = wide.get("xl/worksheets/sheet1.xml") ?? "";
    assert.match(xml, /r="Z1"/);
    assert.match(xml, /r="AA1"/);
    assert.match(xml, /r="AB1"/);
  });

  it("cleans a sheet name Excel would refuse", () => {
    const named = unzip(buildXlsx({ name: "a/b[c]:d*e?f\\g" + "x".repeat(40), rows: [] }));
    const name = /name="([^"]*)"/.exec(named.get("xl/workbook.xml") ?? "")?.[1] ?? "";
    assert.doesNotMatch(name, /[[\]:*?/\\]/);
    assert.ok(name.length <= 31);
  });
});

describe("buildXlsx textColumns", () => {
  const files = unzip(
    buildXlsx({ name: "t", widths: [10, 12], textColumns: [1, 3], rows: [["a", "b"], [1, "7-02"]] }),
  );
  const sheet = files.get("xl/worksheets/sheet1.xml") ?? "";

  it("gives the column itself the Text format, for cells typed later", () => {
    assert.match(sheet, /<col min="2" max="2" width="12" customWidth="1" style="2"\/>/);
    // A text column past the widths still gets its own <col>.
    assert.match(sheet, /<col min="4" max="4" style="2"\/>/);
    assert.match(files.get("xl/styles.xml") ?? "", /<xf numFmtId="49"[^>]*applyNumberFormat="1"\/>/);
  });

  it("writes the cells already there as Text, and leaves the header bold", () => {
    assert.match(sheet, /<c r="B2" s="2" t="inlineStr">/);
    assert.match(sheet, /<c r="B1" s="1" t="inlineStr">/);
    assert.match(sheet, /<c r="A2"><v>1<\/v><\/c>/);
  });
});

describe("buildWorkbook", () => {
  const files = unzip(
    buildWorkbook([
      {
        name: "ბინები",
        rows: [["a", "status", "view"]],
        validations: [
          { column: 1, values: ["თავისუფალი", "გაყიდული"], strict: true, error: "Pick one" },
          { column: 2, values: ["ზღვა", "a, b", 'say "x"'], strict: false },
          { column: 0, values: ["x".repeat(300)], strict: false },
        ],
      },
      { name: "ინსტრუქცია", rows: [["title"], ["1.", "word ".repeat(60)]], widths: [5, 20], wrapColumns: [1], freezeHeader: false },
    ]),
  );

  it("writes every sheet, linked and typed", () => {
    assert.ok(files.has("xl/worksheets/sheet1.xml") && files.has("xl/worksheets/sheet2.xml"));
    const workbook = files.get("xl/workbook.xml") ?? "";
    assert.match(workbook, /<sheet name="ბინები" sheetId="1" r:id="rId1"\/><sheet name="ინსტრუქცია" sheetId="2" r:id="rId2"\/>/);
    const links = files.get("xl/_rels/workbook.xml.rels") ?? "";
    assert.match(links, /Id="rId2"[^>]*Target="worksheets\/sheet2.xml"/);
    assert.match(links, /Id="rId3"[^>]*Target="styles.xml"/);
    assert.match(files.get("[Content_Types].xml") ?? "", /\/xl\/worksheets\/sheet2.xml/);
  });

  it("adds a strict list, a suggesting one, and drops what Excel cannot hold", () => {
    const sheet = files.get("xl/worksheets/sheet1.xml") ?? "";
    assert.match(sheet, /showErrorMessage="1" error="Pick one" sqref="B2:B2000"><formula1>&quot;თავისუფალი,გაყიდული&quot;<\/formula1>/);
    // The comma and the quote cannot be list items; the 300-character list is dropped whole.
    assert.match(sheet, /showErrorMessage="0" sqref="C2:C2000"><formula1>&quot;ზღვა&quot;<\/formula1>/);
    assert.doesNotMatch(sheet, /sqref="A2/);
    assert.match(sheet, /<dataValidations count="2">/);
  });

  it("gives wrapped text a row tall enough, and freezes only when asked", () => {
    const guide = files.get("xl/worksheets/sheet2.xml") ?? "";
    // 300 characters at 16 a line (width 20 x 0.8): 19 lines of 16 points.
    assert.match(guide, /<row r="2" ht="306" customHeight="1">/);
    assert.doesNotMatch(guide, /state="frozen"/);
    assert.match(files.get("xl/worksheets/sheet1.xml") ?? "", /state="frozen"/);
  });
});
