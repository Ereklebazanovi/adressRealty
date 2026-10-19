import assert from "node:assert/strict";
import { test } from "node:test";
import { blankProjectDoc, docFromProject, parseProjectDoc, toProject } from "../lib/projects";
import { visitorAvailability, visitorPlan, visitorPriceText, visitorProject, visitorSelectionItems, matchesPriceBand } from "../lib/project-prices";
import { dict } from "../lib/dictionary";
import { locales, pick } from "../lib/i18n";
import { composeOffer, offerRows } from "../lib/offer-email";
import { composeWhatsappOffer } from "../lib/offer-whatsapp";
import { resolveItems } from "../lib/selections";
import { vipTeasersOf } from "../lib/vip";
import { priceOptions } from "../lib/data";
import { createProjectDraft, getDraft, setProjectFacts, setTexts, startEdit } from "../lib/project-draft";
import type { Availability } from "../lib/availability";

// Synthetic prices with distinct sentinels cover nested data and conversion,
// without a network read, a paid call or a live office save.
const localized = (text: string) => Object.fromEntries(locales.map(locale => [locale, text])) as ReturnType<typeof blankProjectDoc>["about"];
const doc = { ...blankProjectDoc(), slug: "prices-test", name: "Price test", pricesHidden: true,
  location: localized("Georgia"), pricePerSqmUsd: 1739, about: localized("From $83,417; per m² 1739 USD."),
  plans: [{ id: "priceplan1", name: localized("Apartment"), areaSqm: 48, priceFromUsd: 83417, soldOut: false, planImage: "", badges: [] }],
  parking: { spaces: 207, areaSqm: 12.5, priceUsd: 22137 },
};
const project = toProject(doc);
const board: Availability = { updatedAt: null, units: [{ block: "A", number: "101", floor: 1, plan: "Apartment", areaSqm: 48, priceUsd: 83417, status: "available", views: [] }] };

test("price switch defaults defensively and survives every project conversion", () => {
  for (const pricesHidden of [undefined, null, false, 1, "true", {}, []]) assert.equal(parseProjectDoc("x", { pricesHidden }).pricesHidden, false);
  assert.equal(parseProjectDoc("x", { pricesHidden: true }).pricesHidden, true);
  assert.equal(blankProjectDoc().pricesHidden, false);
  assert.equal(docFromProject(project, 10).pricesHidden, true);
});

test("visitor projection strips every saved price before serialization without mutating office data", () => {
  const original = structuredClone({ project, board });
  const publicProject = visitorProject(project), publicBoard = visitorAvailability(board, project);
  assert.equal(publicProject.priceUsd, 0); assert.equal(publicProject.pricePerSqmUsd, 0);
  assert.equal(publicProject.plans[0].priceFromUsd, 0); assert.equal(publicProject.parking!.priceUsd, 0);
  assert.equal(publicBoard.units[0].priceUsd, null);
  const wire = JSON.stringify({ publicProject, publicBoard });
  for (const sentinel of ["83417", "83,417", "1739", "22137"]) assert.ok(!wire.includes(sentinel), sentinel);
  assert.deepEqual({ project, board }, original);
  assert.equal(visitorProject({ ...project, pricesHidden: false }).priceUsd, 83417);
  assert.equal(visitorAvailability(board, { pricesHidden: false }), board);
  assert.equal(visitorAvailability(null, project), null);
  assert.equal(visitorProject(publicProject).priceUsd, 0);
  assert.equal(publicProject.minAreaSqm, 48); assert.equal(publicProject.parking!.spaces, 207);
});

test("all five languages use existing on-request copy in email and WhatsApp, including an independently supplied real plan", () => {
  for (const locale of locales) {
    const request = pick(dict.card.priceOnRequest, locale);
    const rows = offerRows(project, locale, project.plans[0]);
    assert.ok(rows.some(row => row.value === request));
    const email = composeOffer({ project, plan: project.plans[0], locale, note: "Quoted $83,417 or 224,327 GEL." });
    const whatsapp = composeWhatsappOffer({ project, plan: project.plans[0], locale, note: "Quoted $83,417." });
    for (const output of [email.html, email.text, whatsapp]) {
      assert.ok(output.includes(request)); assert.doesNotMatch(output, /[$€₾₽₺₼]\s*\d|83417|83,417|1739|22137|224,327/);
    }
    for (const quote of ["$83,417", "₾224 327", "83,417 USD", "USD 83,417", "1739 ლარი", "$50,000-70,000", "$1M-5M", "$50,000–$70,000"]) assert.equal(visitorPriceText(quote, locale), request);
    assert.equal(visitorPriceText("48 m², floor 12, 207 parking spaces", locale), "48 m², floor 12, 207 parking spaces");
  }
});

test("selection snapshots and hidden notes cannot bypass live policy; gone items also ship no frozen price", () => {
  const item = { projectSlug: project.slug, planId: project.plans[0].id, note: "Quoted $83,417.", snapshot: { projectName: project.name, planName: "Apartment", areaSqm: 48, priceFromUsd: 83417 } };
  const items = visitorSelectionItems(resolveItems({ items: [item] }, [project]), "en");
  assert.doesNotMatch(JSON.stringify(items), /83417|83,417/);
  assert.equal(items[0].state, "available");
  const gone = visitorSelectionItems(resolveItems({ items: [{ ...item, note: "" }] }, []), "en");
  assert.equal(gone[0].item.snapshot.priceFromUsd, 0);
  assert.equal(item.snapshot.priceFromUsd, 83417);
  assert.equal(visitorPlan(project.plans[0], project).priceFromUsd, 0);
});

test("hidden and unknown prices match every budget and VIP teasers expose no price band", () => {
  for (const band of priceOptions) {
    assert.equal(matchesPriceBand(project, band), true);
    assert.equal(matchesPriceBand({ priceUsd: 0 }, band), true);
  }
  assert.equal(matchesPriceBand({ priceUsd: 83417 }, { min: 100000, max: 250000 }), false);
  assert.equal(vipTeasersOf([{ ...project, visibility: "vip" }], "en", () => null)[0].priceBand, null);
});

test("assistant proposals retain hidden policy and real figures, and cannot set the switch through a tool", () => {
  const draft = createProjectDraft({ id: "test", ownerUid: "office", slug: doc.slug, now: "2026-10-13T10:00:00Z" });
  const edit = startEdit(draft, { project: doc, units: board.units, fileName: "", projectUpdateTime: draft.createdAt, boardUpdateTime: draft.createdAt }).draft;
  const changed = setTexts(edit, { about: localized("Updated description") }).draft;
  assert.equal(changed.project.pricesHidden, true);
  assert.equal(getDraft(changed).result.summary!.pricesHidden, true);
  assert.equal(getDraft(changed).result.summary!.fromPriceUsd, 83417);
  assert.equal(setProjectFacts(changed, { pricesHidden: false } as never).result.ok, false);
});

test("a VIP project's WhatsApp text carries the member's personal link instead of a public page", () => {
  // The client page sends VIP projects (2026-10-19); their public page 404s.
  const personal = "https://adressrealty.com/ka/vip/AbCdEfGhIjKl/projects/prices-test";
  const text = composeWhatsappOffer({ project, locale: "ka", url: personal });
  assert.ok(text.includes(personal)); assert.doesNotMatch(text, /\/ka\/projects\/prices-test/);
  assert.match(composeWhatsappOffer({ project, locale: "ka" }), /\/ka\/projects\/prices-test/);
});
