import test from "node:test";
import assert from "node:assert/strict";
import { CATALOGUE_DRAWING_LABEL, createProjectDraft, draftToPublishable, linkCatalogueDrawings, setUnits, type CatalogueApartment, type ProjectDraft } from "../lib/project-draft";
import { catalogueApartments, parseCatalogueDrawings } from "../lib/assistant/catalogue-drawings";
import type { GoogleIO } from "../lib/assistant/google-links";
import type { AvailabilityUnit } from "../lib/availability";

/** A catalogue's apartment-to-drawing assignment links drawings without the
 * model and without a per-drawing office confirmation (the user, 2026-10-16). */
const d1 = "https://showfiles.net/h0D6Agr1.jpg", d2 = "https://showfiles.net/h0laAgrJ.jpg";
const i1 = "https://res.cloudinary.com/demo/image/upload/v1/address-realty/plans/one.jpg", i2 = "https://res.cloudinary.com/demo/image/upload/v1/address-realty/plans/two.jpg";
const unit = (number: string, areaSqm: number, block = ""): AvailabilityUnit => ({ block, number, floor: Number(number.slice(0, -2)) || 1, areaSqm, plan: "Studio", priceUsd: 80000, status: "available", views: [] });
const row = (number: string, areaSqm: number, drawing: string, house = "1", section = "1"): CatalogueApartment => ({ number, house, section, areaSqm, drawing });
function draftWith(units: AvailabilityUnit[]): ProjectDraft {
  const outcome = setUnits(createProjectDraft({ id: "catalogue", ownerUid: "broker", slug: "next-oriental", now: "2026-10-16T10:00:00Z" }), { mode: "replace", units });
  assert.equal(outcome.result.ok, true); return outcome.draft;
}

test("catalogue drawings link by number and area as confirmed own plans; a wrong area or another catalogue's drawing is not linked", () => {
  const draft = draftWith([unit("501", 36.6), unit("601", 36.7), unit("502", 52.9), unit("503", 40)]);
  const result = linkCatalogueDrawings(draft, { apartments: [row("501", 36.6, d1), row("601", 36.6, d1), row("502", 60, d2), row("503", 40, "https://showfiles.net/other.jpg")], drawings: [{ drawing: d1, image: i1 }, { drawing: d2, image: i2 }] });
  assert.equal(result.result.ok, true); assert.equal(result.linked, 2);
  assert.deepEqual(result.draft.project.layoutImages, [{ image: i1, areaSqm: null, block: "", number: "501, 601" }]);
  assert.deepEqual(result.draft.drawingConfirmations, [{ image: i1, block: "", proposedNumbers: "501, 601", printedLabel: CATALOGUE_DRAWING_LABEL, confirmed: true }]);
  assert.ok(draftToPublishable(result.draft).problems.every(p => !p.startsWith("Broker confirmation required")));
  // Linking again changes nothing: both apartments already have their plan.
  const again = linkCatalogueDrawings(result.draft, { apartments: [row("501", 36.6, d1), row("601", 36.6, d1)], drawings: [{ drawing: d1, image: i1 }] });
  assert.equal(again.linked, 0); assert.deepEqual(again.draft, result.draft);
});

test("an apartment that already has a drawing keeps it, and a number shared by two buildings needs its block", () => {
  const draft = draftWith([unit("501", 36.6), unit("501", 36.6, "2")]);
  draft.project.layoutImages = [{ image: i2, areaSqm: null, block: "", number: "501" }];
  draft.drawingConfirmations = [{ image: i2, block: "", proposedNumbers: "501", printedLabel: "501", confirmed: true }];
  const result = linkCatalogueDrawings(draft, { apartments: [row("501", 36.6, d1, "1"), row("501", 36.6, d1, "2")], drawings: [{ drawing: d1, image: i1 }] });
  assert.equal(result.linked, 0);
  assert.deepEqual(result.draft.project.layoutImages.map(d => [d.image, d.block, d.number]), [[i2, "", "501"]]);
  const matched = linkCatalogueDrawings(draftWith([unit("501", 36.6, "2")]), { apartments: [row("501", 36.6, d1, "1"), row("501", 36.6, d1, "2")], drawings: [{ drawing: d1, image: i1 }] });
  assert.equal(matched.linked, 1); assert.equal(matched.draft.project.layoutImages[0].block, "2");
  const ambiguous = linkCatalogueDrawings(draftWith([unit("501", 36.6, "A")]), { apartments: [row("501", 36.6, d1, "1"), row("501", 36.6, d1, "2")], drawings: [{ drawing: d1, image: i1 }] });
  assert.equal(ambiguous.linked, 0);
});

test("a drawing serving a tall riser is split into number lists the drawing parser keeps", () => {
  const units = Array.from({ length: 60 }, (_, i) => unit(`${i + 2}05`, 36.8));
  const result = linkCatalogueDrawings(draftWith(units), { apartments: units.map(u => row(u.number, 36.8, d1)), drawings: [{ drawing: d1, image: i1 }] });
  assert.equal(result.result.ok, true); assert.equal(result.linked, 60);
  assert.ok(result.draft.project.layoutImages.length > 1 && result.draft.project.layoutImages.every(d => d.number.length <= 200 && d.areaSqm === 36.8));
  assert.equal(result.draft.project.layoutImages.flatMap(d => d.number.split(", ")).length, 60);
});

test("a picture whose access does not match the project is refused, not linked", () => {
  const vipImage = "https://res.cloudinary.com/demo/image/authenticated/v1/address-realty/plans/one.jpg";
  const result = linkCatalogueDrawings(draftWith([unit("501", 36.6)]), { apartments: [row("501", 36.6, d1)], drawings: [{ drawing: d1, image: vipImage }] });
  assert.equal(result.result.ok, false); assert.equal(result.linked, 0);
});

test("the browser names pictures only; the server re-reads the catalogue for which apartments each drawing belongs to", async () => {
  const link = "https://flatshow.property/Tbilisi_Oriental";
  assert.deepEqual(parseCatalogueDrawings([{ link, drawing: d1, image: i1 }]), [{ link, drawing: d1, image: i1 }]);
  for (const bad of [[], [{ link, drawing: "https://evil.test/a.jpg", image: i1 }], [{ link, drawing: d1, image: "https://evil.test/a.jpg" }], [{ link: "https://evil.test/x", drawing: d1, image: i1 }], [{ link, drawing: d1, image: i1, apartments: ["501"] }]]) assert.throws(() => parseCatalogueDrawings(bad));
  const placement = (id: string, img: string) => ({ id, "placement.type": "apartments", "placement.numeration": id, "placement.floor": ["5"], "placement.total_area": "36.60", "placement.total_price": "80000", "placement_status.module_name": "AVAILABLE", "placement.planning_type": "Studio", "placement.house": "1", "placement.section": "1", main_filter_img: img });
  const calls: string[] = [];
  const io: GoogleIO = { resolve: async () => [{ address: "104.21.80.1" }], fetch: async input => {
    const target = new URL(String(input)); calls.push(target.hostname);
    if (target.hostname === "pro-api.flat.show") return Response.json({ "hydra:member": [{ id: "fs_complex_uid" }], "hydra:totalItems": 1 });
    if (target.hostname === "dev1.flat.show") return Response.json({ apartments: { filter_all_data: { a: placement("501", d1), b: placement("502", d2) } } });
    throw new Error("Unexpected host " + target.hostname);
  } };
  assert.deepEqual(await catalogueApartments([{ link, drawing: d1, image: i1 }], AbortSignal.timeout(5000), io), [{ number: "501", house: "1", section: "1", areaSqm: 36.6, drawing: d1 }]);
  assert.ok(!calls.includes("showfiles.net"));
});
