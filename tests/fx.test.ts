import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { READER_CURRENCY, estimateFromUsd, parseNbgRates, type FxRates } from "@/lib/fx";

/** The shape NBG answers with, trimmed to what the parser reads. */
function day(currencies: { code: string; quantity: number; rate: number }[]) {
  return [{ date: "2026-09-25T00:00:00.000Z", currencies }];
}

const LIVE = day([
  { code: "AED", quantity: 10, rate: 7.1382 },
  { code: "AZN", quantity: 1, rate: 1.5424 },
  { code: "RUB", quantity: 100, rate: 3.0834 },
  { code: "TRY", quantity: 1, rate: 0.0537 },
  { code: "USD", quantity: 1, rate: 2.6218 },
]);

describe("parseNbgRates", () => {
  it("reads lari per one unit of the currencies the site uses", () => {
    const rates = parseNbgRates(LIVE);
    assert.deepEqual(rates, {
      validFrom: "2026-09-25T00:00:00.000Z",
      gelPer: { AZN: 1.5424, TRY: 0.0537, USD: 2.6218 },
    });
  });

  it("divides out the quantity a rate is quoted per", () => {
    const rates = parseNbgRates(
      day([
        { code: "USD", quantity: 1, rate: 2.6 },
        { code: "TRY", quantity: 10, rate: 0.54 },
      ]),
    );
    // 0.54 / 10 is 0.054000000000000006 in floating point; the estimates
    // round long after this, so closeness is the property that matters.
    assert.ok(Math.abs((rates?.gelPer.TRY ?? 0) - 0.054) < 1e-12);
  });

  it("rejects anything that is not a day of rates", () => {
    assert.equal(parseNbgRates(null), null);
    assert.equal(parseNbgRates({}), null);
    // What the `currencies=` filter answers without a date.
    assert.equal(parseNbgRates([]), null);
    assert.equal(parseNbgRates([{ currencies: "nope" }]), null);
  });

  it("rejects a day without a sane dollar rate", () => {
    assert.equal(parseNbgRates(day([{ code: "AZN", quantity: 1, rate: 1.5 }])), null);
    assert.equal(parseNbgRates(day([{ code: "USD", quantity: 1, rate: 999 }])), null);
    assert.equal(parseNbgRates(day([{ code: "USD", quantity: 1, rate: 0.1 }])), null);
  });

  it("skips a malformed row instead of failing the whole day", () => {
    const rates = parseNbgRates(
      day([
        { code: "USD", quantity: 1, rate: 2.6 },
        { code: "AZN", quantity: 0, rate: 1.5 },
        { code: "TRY", quantity: 1, rate: -1 },
      ]),
    );
    assert.deepEqual(rates?.gelPer, { USD: 2.6 });
  });
});

describe("estimateFromUsd", () => {
  const rates = parseNbgRates(LIVE) as FxRates;

  it("converts through the lari and rounds to the hundred", () => {
    // 89 000 x 2.6218 / 1.5424 = 151 283.6
    assert.equal(estimateFromUsd(89_000, "AZN", rates), 151_300);
  });

  it("rounds to the thousand once the figure runs to millions", () => {
    // 89 000 x 2.6218 / 0.0537 = 4 345 285
    assert.equal(estimateFromUsd(89_000, "TRY", rates), 4_345_000);
  });

  it("answers null when NBG did not list that currency", () => {
    assert.equal(estimateFromUsd(1_000, "AZN", { validFrom: "", gelPer: { USD: 2.6 } }), null);
  });
});

describe("READER_CURRENCY", () => {
  it("switches only where one currency is certain", () => {
    assert.equal(READER_CURRENCY.az, "AZN");
    assert.equal(READER_CURRENCY.tr, "TRY");
    for (const locale of ["ka", "en", "ru"] as const) {
      assert.equal(READER_CURRENCY[locale], "GEL");
    }
  });
});
