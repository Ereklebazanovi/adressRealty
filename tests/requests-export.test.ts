import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { LeadRow } from "@/lib/firebase/leads-admin";
import { COLUMNS, rowOf } from "@/components/admin/requests-export";

const lead = (overrides: Partial<LeadRow> = {}): LeadRow => ({
  id: "x",
  createdAt: new Date("2026-09-26T18:00:00Z"),
  statusChangedAt: null,
  status: "new",
  channel: "form",
  placement: "contact_section",
  locale: "en",
  path: "/en/contact",
  project: null,
  unit: null,
  message: null,
  contactName: "Dana Levi",
  phone: "972501234567",
  email: null,
  consent: false,
  preferredChannel: null,
  purpose: null,
  budget: null,
  tourPackage: null,
  broker: null,
  country: "IL",
  ...overrides,
});

/** The cell under a header, so a test names columns rather than counting. */
const cell = (row: LeadRow, header: string) => {
  const index = COLUMNS.findIndex((column) => column.header === header);
  assert.ok(index >= 0, `a "${header}" column`);
  return rowOf(row)[index];
};

describe("requests export", () => {
  it("writes exactly one cell per column", () => {
    assert.equal(rowOf(lead()).length, COLUMNS.length);
  });

  it("puts each answer under its own header, in Georgian", () => {
    const row = lead({ preferredChannel: "viber", purpose: "residence", budget: "over_5m" });
    assert.equal(cell(row, "დაკავშირება"), "Viber");
    assert.equal(cell(row, "მიზანი"), "საცხოვრებლად");
    assert.equal(cell(row, "ბიუჯეტი"), "$5M+");
    // And nothing after them moved.
    assert.equal(cell(row, "ტელეფონი"), "+972501234567");
    assert.equal(cell(row, "ქვეყანა"), "IL");
  });

  it("names the tour package a booking asked for", () => {
    const row = lead({ placement: "tour_booking", tourPackage: { id: "abc123", name: "ბათუმის ტური" } });
    assert.equal(cell(row, "ტურის პაკეტი"), "ბათუმის ტური");
    assert.equal(cell(lead(), "ტურის პაკეტი"), null);
  });

  it("leaves the three cells empty for a lead that answered nothing", () => {
    const row = lead();
    assert.equal(cell(row, "დაკავშირება"), null);
    assert.equal(cell(row, "მიზანი"), null);
    assert.equal(cell(row, "ბიუჯეტი"), null);
  });
});
