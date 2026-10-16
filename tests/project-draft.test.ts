import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  addLayoutImages, addPhotos, askOffice, copyViolations, createProjectDraft, draftDiff, draftToPublishable,
  getDraft, resolveQuestion, setPlanNames, setProjectFacts, setTexts, setUnits, startEdit,
  type ProjectDraft, type ProjectSnapshot,
} from "../lib/project-draft";
import { dispatchDraftTool, PROJECT_DRAFT_TOOLS, type DraftToolCall } from "../lib/project-draft-tools";
import { parseProjectDoc } from "../lib/projects";
import { plansFromBoard } from "../lib/project-board";
import { layoutMatchFor } from "../lib/layout-images";
import { locales } from "../lib/i18n";

// No live credentials or requests: the checked-in fixture is a public REST
// snapshot captured read-only on 2026-10-06. Every writer below uses fake fetch.
for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "draft-test";
const { decodeFields } = await import("../lib/firebase/projects-read");
const { ProjectDraftStore, DraftStoreError, encodeFields, assertDraftSize } = await import("../lib/firebase/project-drafts");
const route = await import("../app/api/admin/drafts/route");
const raw = JSON.parse(readFileSync(new URL("./fixtures/project-drafts/tbilisi-acres.json", import.meta.url), "utf8"));
const projectFields = decodeFields(raw.projects.fields);
const boardFields = decodeFields(raw.availability.fields);
const acres: ProjectSnapshot = {
  project: parseProjectDoc("tbilisi-acres", projectFields), units: boardFields.units as ProjectSnapshot["units"],
  fileName: typeof boardFields.fileName === "string" ? boardFields.fileName : "",
  projectUpdateTime: raw.projects.updateTime, boardUpdateTime: raw.availability.updateTime,
};
const empty = (slug = "tbilisi-acres", visibility: "public" | "vip" = "public") => createProjectDraft({ id: "test-draft", slug, visibility, ownerUid: "broker-one", now: "2026-10-06T08:00:00Z" });
const context = { getProject: async (slug: string) => { assert.equal(slug, acres.project.slug); return structuredClone(acres); }, listProjects: async () => [structuredClone(acres)] };
const openEdit = () => startEdit(empty(), acres).draft;
const cloud = "https://res.cloudinary.com/test/image/upload/v1/photo.jpg";
const protectedCloud = cloud.replace("/upload/", "/authenticated/");

/** Written tool sequence, rather than stuffing a project snapshot into a draft. */
function acresCalls(): DraftToolCall[] {
  const p = acres.project;
  return [
    { name: "ask_office", input: { id: "handover", question: "What year and quarter is handover?" } },
    { name: "set_project_facts", input: { name: p.name, developer: p.developer, location: p.location, district: p.district, status: p.status, floors: p.floors, mapQuery: p.mapQuery, pricePerSqmUsd: p.pricePerSqmUsd, amenities: p.amenities } },
    { name: "set_texts", input: { about: p.about, highlight: p.highlight, imageAlt: p.imageAlt } },
    { name: "set_units", input: { mode: "replace", units: acres.units, sourceFiles: ["Acres price list.pdf"] } },
    { name: "set_plan_names", input: { plans: p.plans.map(plan => ({ boardPlan: plan.boardPlan!, name: plan.name, planImage: plan.planImage, id: plan.id })) } },
    { name: "add_photos", input: { main: p.image, photos: p.gallery } },
    { name: "add_layout_images", input: { drawings: p.layoutImages } },
    { name: "resolve_question", input: { id: "handover", answer: "The office confirmed 2030 Q4." } },
    { name: "set_project_facts", input: { handover: p.handover } },
    { name: "get_draft", input: {} },
  ];
}

test("Acres: all 129 apartments and every tool-settable project field reconstructed with zero problems", async () => {
  let draft = empty();
  for (const call of acresCalls()) {
    const outcome = await dispatchDraftTool(draft, call);
    assert.equal(outcome.result.ok, true, `${call.name}: ${outcome.result.refused.join(" ")}`);
    draft = outcome.draft;
  }
  const published = draftToPublishable(draft);
  assert.deepEqual(published.problems, []);
  assert.equal(published.units.length, 129);
  assert.deepEqual(published.units, acres.units);
  const comparable = (p: Record<string, unknown>) => Object.fromEntries(Object.entries(p).filter(([key]) => !["updatedAt", "updatedBy", "order", "motion"].includes(key)));
  assert.deepEqual(comparable(published.project), comparable({ ...projectFields, pricesHidden: false }));
  // Explicit acceptance gap approved by the user: motion needs repo files
  // and a deployment. No draft tool sets it during new-project reconstruction.
  assert.equal(published.project.motion, null);
  assert.ok(acres.project.motion?.loop);
  assert.ok(acres.project.motion?.films.length);
  assert.ok(draft.drawingConfirmations.length === 0);
  for (const unit of draft.units) assert.equal(layoutMatchFor(unit, draft.project.layoutImages)?.exact ?? false, false);
  assert.equal(getDraft(draft).result.summary!.fromPriceUsd, 98040);
});

test("all 12 tool schemas are closed recursively and contain no publishing or deletion capability", () => {
  assert.deepEqual(PROJECT_DRAFT_TOOLS.map(t => t.name), ["list_projects", "get_project", "start_edit", "get_draft", "set_project_facts", "set_texts", "set_units", "set_plan_names", "add_photos", "add_layout_images", "ask_office", "resolve_question"]);
  function check(v: unknown) {
    if (!v || typeof v !== "object") return;
    if ((v as { type?: string }).type === "object") assert.equal((v as { additionalProperties?: boolean }).additionalProperties, false);
    Object.values(v).forEach(check);
  }
  PROJECT_DRAFT_TOOLS.forEach(t => check(t.input_schema));
});

test("read tools report board minima, per-block counts, missing content and office problems without changing draft", async () => {
  const missing = structuredClone(acres);
  missing.project.slug = "missing-project";
  missing.project.motion = null; missing.project.layoutImages = []; missing.project.handover = null;
  const original = empty();
  const result = await dispatchDraftTool(original, { name: "list_projects", input: {} }, { ...context, listProjects: async () => [acres, missing] });
  assert.equal(result.draft, original);
  assert.deepEqual(result.result.projects![0].counts, { total: 129, available: 121, reserved: 8, sold: 0, unavailable: 0 });
  assert.equal(result.result.projects![0].fromPriceUsd, 98040);
  assert.ok(result.result.projects![1].missing.includes("No film."));
  assert.ok(result.result.projects![1].missing.includes("No drawings."));
  assert.ok(result.result.projects![1].missing.includes("Unknown handover."));
  const full = await dispatchDraftTool(empty("another-project"), { name: "get_project", input: { slug: "tbilisi-acres" } }, context);
  assert.equal(full.result.summary!.slug, "tbilisi-acres");
  assert.equal(full.draft.slug, "another-project");
  assert.equal(full.result.summary!.blocks.length, new Set(acres.units.map(u => u.block)).size);
  const draft = askOffice(openEdit(), { id: "coverage", question: "Does this price list cover the full building or only two floors?" }).draft;
  const summary = getDraft(draft).result.summary!;
  assert.ok(summary.problems.every(p => !p.includes("only two floors")));
  assert.deepEqual(summary.questions, draft.questions);
});

test("start_edit snapshots versions and preserves media; cannot overwrite work or change another project's slug", async () => {
  const outcome = await dispatchDraftTool(empty(), { name: "start_edit", input: { slug: "tbilisi-acres" } }, context);
  assert.equal(outcome.result.ok, true);
  assert.equal(outcome.draft.base!.projectUpdateTime, acres.projectUpdateTime);
  assert.equal(outcome.draft.base!.boardUpdateTime, acres.boardUpdateTime);
  assert.deepEqual(outcome.draft.project.motion, acres.project.motion);
  assert.equal(startEdit(outcome.draft, acres).result.ok, false);
  assert.equal(startEdit(setProjectFacts(empty(), { name: "Work in progress" }).draft, acres).result.ok, false);
  assert.equal((await dispatchDraftTool(empty("other"), { name: "start_edit", input: { slug: "tbilisi-acres" } }, context)).result.ok, false);
  await assert.rejects(dispatchDraftTool(empty(), { name: "start_edit", input: { slug: "tbilisi-acres" } }, { ...context, getProject: async () => { throw new DraftStoreError("VIP access denied", 403); } }), /VIP access denied/);
});

test("facts refuse parser losses and unknown amenities; schema refuses foreign fields at every depth", async () => {
  const draft = empty();
  assert.equal(setProjectFacts(draft, { name: "A valid name", floors: 12, handover: { year: 2030, quarter: 2 }, amenities: ["garden"] }).result.ok, true);
  for (const input of [{ status: "finished" }, { floors: -1 }, { floors: 12.5 }, { handover: { year: 1999, quarter: 2 } }, { amenities: ["unknown"] }, { name: "x".repeat(121) }, { location: { ka: "location" } }]) {
    const result = setProjectFacts(draft, input as Parameters<typeof setProjectFacts>[1]);
    assert.equal(result.result.ok, false, JSON.stringify(input));
    assert.equal(result.draft, draft);
  }
  for (const input of [{ slug: "INVALID link" }, { visibility: "vip" }, { motion: acres.project.motion }, { location: { ...acres.project.location, de: "Berlin" } }, { handover: { year: 2030, quarter: 2, save: true } }]) {
    assert.equal((await dispatchDraftTool(draft, { name: "set_project_facts", input })).result.ok, false);
  }
  assert.equal((await dispatchDraftTool(draft, { name: "publish" as DraftToolCall["name"], input: {} })).result.ok, false);
});

test("text copy rules apply in all five languages and quote the offending phrase", async () => {
  const forbidden = { ka: ["ლოტი", "ბუტიკი"], ru: ["лот", "бутик"], en: ["lot", "boutique"], tr: ["lot", "butik"], az: ["lot", "butik", "butiq"] };
  for (const locale of locales) {
    for (const phrase of [...forbidden[locale], "—", "Address Realty"]) {
      const result = await dispatchDraftTool(empty(), { name: "set_texts", input: { about: { ka: "Valid Georgian source", [locale]: `Premium ${phrase} apartment` } } });
      assert.equal(result.result.ok, false, `${locale}: ${phrase}`);
      assert.ok(result.result.refused.join(" ").includes(phrase));
    }
  }
  assert.equal(setTexts(empty(), { about: { en: "No Georgian" } }).result.ok, false);
  const accepted = setTexts(empty(), { about: { ka: "Premium apartment - Adress Realty" }, highlight: { ka: "20% in installments" } });
  assert.equal(accepted.result.ok, true);
  assert.equal(accepted.draft.project.about.en, "");
  assert.deepEqual(copyViolations("Pilot, пилот, პილოტი, allotted address"), []);
  assert.equal(setProjectFacts(empty(), { name: "Address Realty" }).result.ok, false);
  assert.equal(setPlanNames(openEdit(), { plans: [{ boardPlan: acres.project.plans[0].boardPlan!, name: { ...acres.project.plans[0].name, ru: "бутик" }, planImage: cloud }] }).result.ok, false);
});

test("board refusals are grouped, count errors and show only three examples", () => {
  const rows = acres.units.map((u, i) => ({ ...u, number: String(i), priceUsd: -1 }));
  const outcome = setUnits(empty(), { mode: "replace", units: rows });
  assert.equal(outcome.result.ok, false);
  assert.equal(outcome.result.refused.length, 1);
  assert.match(outcome.result.refused[0], /price.*Count: 129; example rows: 1, 2, 3/);
  assert.equal(outcome.draft.units.length, 0);
});

test("dispatcher groups malformed statuses and structural row errors instead of listing schema paths", async () => {
  const rows = acres.units.map((u, i) => ({ ...u, number: String(i), status: "uncertain" }));
  const outcome = await dispatchDraftTool(empty(), { name: "set_units", input: { mode: "replace", units: rows } });
  assert.equal(outcome.result.ok, false);
  assert.equal(outcome.result.refused.length, 1);
  assert.match(outcome.result.refused[0], /Count: 129/);
});

test("apartment mutations return validated whole-board counts, including retained rows and every status", async () => {
  const base = acres.units.find(u => u.status === "available")!;
  const rows = [
    ...Array.from({ length: 17 }, (_, i) => ({ ...base, block: "A", number: `A${i + 1}` })),
    ...Array.from({ length: 16 }, (_, i) => ({ ...base, block: "C", number: `C${i + 1}` })),
    ...(["reserved", "sold", "unavailable"] as const).map((status, i) => ({ ...base, block: "B", number: `B${i + 1}`, status })),
  ];
  const created = await dispatchDraftTool(empty(), { name: "set_units", input: { mode: "replace", units: rows } });
  assert.equal(created.result.ok, true);
  assert.deepEqual(created.result.summary!.counts, { total: 36, available: 33, reserved: 1, sold: 1, unavailable: 1 });
  assert.deepEqual(created.result.summary!.blocks.map(b => [b.block, b.total]), [["A", 17], ["C", 16], ["B", 3]]);
  assert.equal("units" in created.result.summary!, false, "No whole-board row echo is needed to give exact counts");
  const merged = await dispatchDraftTool(created.draft, { name: "set_units", input: { mode: "merge", units: [{ ...rows[32], status: "sold" }] } });
  assert.deepEqual(merged.result.summary!.counts, { total: 36, available: 32, reserved: 1, sold: 2, unavailable: 1 });
  assert.equal(merged.result.summary!.blocks.find(b => b.block === "C")!.available, 15);
  assert.equal(merged.result.summary!.blocks.find(b => b.block === "A")!.total, 17);
  const refused = await dispatchDraftTool(merged.draft, { name: "set_units", input: { mode: "merge", units: [{ ...base, priceUsd: -1 }] } });
  assert.equal(refused.result.ok, false); assert.equal(refused.result.summary, undefined);
  assert.equal(refused.draft, merged.draft);
});

test("all board validation categories are refused through the existing validator", () => {
  const valid = acres.units.find(u => u.priceUsd !== null)!;
  for (const patch of [{ priceUsd: -1 }, { priceUsd: 0 }, { areaSqm: -2 }, { floor: 201 }, { floor: 1.5 }, { number: "" }, { block: "x".repeat(21) }, { plan: "x".repeat(61) }, { status: "unknown" }, { views: ["unknown"] }]) {
    assert.equal(setUnits(empty(), { mode: "replace", units: [{ ...valid, ...patch } as typeof valid] }).result.ok, false, JSON.stringify(patch));
  }
  assert.equal(setUnits(empty(), { mode: "replace", units: [valid, valid] }).result.ok, false);
  assert.equal(setUnits(empty(), { mode: "replace", units: [] }).result.ok, false);
});

test("merge uses block and number; omitted rows need keep/sold and are never deleted", () => {
  const draft = openEdit();
  const sale = { ...draft.units[2], status: "sold" as const };
  const merged = setUnits(draft, { mode: "merge", units: [sale] });
  assert.equal(merged.result.ok, true);
  assert.equal(merged.draft.units.length, 129);
  assert.equal(merged.draft.units[2].status, "sold");
  assert.deepEqual(merged.draft.units[3], draft.units[3]);
  assert.equal(setUnits(draft, { mode: "replace", units: [sale] }).result.ok, false);
  const kept = setUnits(draft, { mode: "replace", units: [sale], missing: "keep" });
  assert.equal(kept.draft.units.length, 129);
  assert.ok(kept.result.changed.some(s => s.includes("128 omitted apartments kept")));
  const sold = setUnits(draft, { mode: "replace", units: [sale], missing: "sold" });
  assert.equal(sold.draft.units.length, 129);
  assert.ok(sold.draft.units.every(u => u.status === "sold"));
  const noPrices = setUnits(draft, { mode: "merge", units: draft.units.map(u => ({ ...u, priceUsd: null })) }).draft;
  assert.equal(getDraft(noPrices).result.summary!.fromPriceUsd, null);
  assert.ok(getDraft(noPrices).result.summary!.plans.every(p => p.priceFromUsd === 0));
});

test("plan names must be board groups with five locales; ids, figures and source layout survive", () => {
  const draft = openEdit(), before = draft.project.plans[0];
  const result = setPlanNames(draft, { plans: [{ boardPlan: before.boardPlan!, name: Object.fromEntries(locales.map(l => [l, "Renamed apartment"])) as typeof before.name, planImage: cloud }] });
  assert.equal(result.result.ok, true);
  assert.equal(result.draft.project.plans[0].id, before.id);
  assert.equal(result.draft.project.plans[0].boardPlan, before.boardPlan);
  assert.deepEqual(result.draft.project.plans[0].name, Object.fromEntries(locales.map(l => [l, "Renamed apartment"])));
  assert.equal(setPlanNames(draft, { plans: [{ boardPlan: "not on board", name: before.name, planImage: cloud }] }).result.ok, false);
  assert.equal(setPlanNames(draft, { plans: [{ boardPlan: before.boardPlan!, name: { ...before.name, en: "" }, planImage: cloud }] }).result.ok, false);
  const derived = plansFromBoard(acres.project.plans, acres.units);
  assert.deepEqual(derived.map(p => p.id), acres.project.plans.map(p => p.id));
  assert.equal(setPlanNames(draft, { plans: [{ boardPlan: before.boardPlan!, name: before.name, planImage: cloud, id: "abcdefgh" }] }).result.ok, false);
});

test("public/VIP access guards cover gallery, hero, plan pictures and drawings, with exact URL host validation", async () => {
  assert.equal(addPhotos(empty(), { photos: [{ src: cloud, kind: "exterior" }], main: cloud }).result.ok, true);
  assert.equal(addPhotos(empty("tbilisi-acres", "vip"), { photos: [{ src: protectedCloud, kind: "exterior" }], main: protectedCloud }).result.ok, true);
  for (const [visibility, url] of [["vip", cloud], ["public", protectedCloud]] as const) {
    const draft = setUnits(empty("tbilisi-acres", visibility), { mode: "replace", units: acres.units }).draft;
    assert.equal(addPhotos(draft, { photos: [{ src: url, kind: "exterior" }] }).result.ok, false);
    assert.equal(addPhotos(draft, { photos: [], main: url }).result.ok, false);
    assert.equal(setPlanNames(draft, { plans: [{ boardPlan: acres.units[0].plan, name: acres.project.plans.find(p => p.boardPlan === acres.units[0].plan)!.name, planImage: url }] }).result.ok, false);
    assert.equal(addLayoutImages(draft, { drawings: [{ image: url, areaSqm: 45, block: "", number: "" }] }).result.ok, false);
  }
  for (const src of ["https://evil.test/res.cloudinary.com/test/image/upload/x", "https://res.cloudinary.com.evil.test/test/image/upload/x", "https://res.cloudinary.com/test/image/fetch/x"]) assert.equal(addPhotos(empty(), { photos: [{ src, kind: "exterior" }] }).result.ok, false);
  assert.equal((await dispatchDraftTool(empty(), { name: "add_photos", input: { photos: [{ src: cloud, kind: "unknown" }] } })).result.ok, false);
});

test("drawing number evidence is required and only broker confirmation may unblock publication", async () => {
  const draft = openEdit();
  const drawing = { image: cloud, areaSqm: 45, block: "2-1", number: "N7" };
  assert.equal(addLayoutImages(draft, { drawings: [drawing] }).result.ok, false);
  assert.equal(addLayoutImages(draft, { drawings: [{ ...drawing, printed_label: "N8" }] }).result.ok, false);
  const proposed = addLayoutImages(draft, { drawings: [{ ...drawing, printed_label: "Apartment N7" }] });
  assert.equal(proposed.result.ok, true);
  assert.equal(proposed.draft.project.layoutImages.at(-1)!.number, "");
  assert.equal(proposed.draft.drawingConfirmations.at(-1)!.confirmed, false);
  assert.ok(draftToPublishable(proposed.draft).problems.some(p => p.includes("Broker confirmation required")));
  assert.equal((await dispatchDraftTool(draft, { name: "add_layout_images", input: { drawings: [{ ...drawing, printed_label: "N7", confirmed: true }] } })).result.ok, false);
  assert.equal(addLayoutImages(draft, { drawings: [{ ...drawing, number: "", areaSqm: null }] }).result.ok, false);
  assert.equal(addLayoutImages(draft, { drawings: [{ ...drawing, number: "", areaSqm: -1 }] }).result.ok, false);
  const area = addLayoutImages(draft, { drawings: [{ ...drawing, number: "" }] });
  assert.equal(area.result.ok, true);
  assert.deepEqual(draftToPublishable(area.draft).problems, []);
});

test("questions persist until explicitly answered without blocking by themselves; answers never change facts or confirm drawings", () => {
  const draft = askOffice(openEdit(), { id: "red", question: "Are the red rows reserved or sold?" }).draft;
  assert.deepEqual(draftToPublishable(draft).problems, []);
  assert.equal(askOffice(draft, { id: "red", question: "Replace question" }).result.ok, false);
  assert.equal(resolveQuestion(draft, { id: "missing", answer: "sold" }).result.ok, false);
  assert.equal(resolveQuestion(draft, { id: "red", answer: " " }).result.ok, false);
  const answered = resolveQuestion(draft, { id: "red", answer: "Reserved, confirmed by the office." }).draft;
  assert.deepEqual(draftToPublishable(answered).problems, []);
  assert.deepEqual(answered.units, draft.units);
  assert.deepEqual(answered.project, draft.project);
});

test("numbered drawings require matching confirmation even if draft fields are constructed directly", () => {
  const draft = openEdit();
  draft.project.layoutImages.push({ image: cloud, areaSqm: 45, block: "2-1", number: "N7" });
  assert.ok(draftToPublishable(draft).problems.some(p => p.includes("Broker confirmation required")));
});

function threeChanges() {
  let draft = openEdit();
  const unit = draft.units.find(u => u.status === "available")!;
  draft = setUnits(draft, { mode: "merge", units: [{ ...unit, status: "sold" }] }).draft;
  draft = setProjectFacts(draft, { handover: { year: 2030, quarter: 2 } }).draft;
  draft = addPhotos(draft, { photos: [], main: draft.project.gallery[1].src }).draft;
  return draft;
}
test("Acres edit diff lists the sale, quarter, main photo and its removal from gallery; source snapshot remains intact", () => {
  const draft = threeChanges(), diff = draftDiff(draft);
  assert.deepEqual(diff.problems, []);
  assert.equal(diff.projectChanges.length, 3);
  assert.equal(diff.apartmentChanges.length, 1);
  assert.ok(diff.projectChanges.some(s => s === "handover: 2030 Q4 -> 2030 Q2"));
  assert.ok(diff.projectChanges.some(s => s.startsWith("Main photo:")));
  assert.ok(diff.projectChanges.some(s => s.startsWith("gallery:")));
  assert.ok(draft.project.gallery.every(photo => photo.src !== draft.project.image));
  assert.match(diff.apartmentChanges[0], /available -> sold/);
  assert.deepEqual(draft.base, acres);
  assert.deepEqual(draft.project.motion, acres.project.motion);
});

async function mockFetch<T>(handler: (url: string, init: RequestInit) => Response | Promise<Response>, run: () => Promise<T>) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (url, init = {}) => handler(String(url), init)) as typeof fetch;
  try { return await run(); } finally { globalThis.fetch = original; }
}
const jsonResponse = (body: unknown, status = 200) => Response.json(body, { status });
const ownDoc = (draft: ProjectDraft, updateTime = "2026-10-06T08:10:00Z") => {
  const fields = encodeFields(draft);
  fields.createdAt = { timestampValue: draft.createdAt }; fields.updatedAt = { timestampValue: draft.updatedAt };
  return { name: `projects/draft-test/databases/(default)/documents/projectDrafts/${draft.id}`, fields, updateTime };
};

test("applyEdit refuses either moved source version before any write; commit races return conflict without retries", async () => {
  for (const moved of ["projects", "availability"]) {
    let commits = 0;
    await mockFetch((url, init) => {
      assert.equal((init.headers as Record<string, string>).authorization, "Bearer broker-token");
      if (url.endsWith(":beginTransaction")) return jsonResponse({ error: { status: "PERMISSION_DENIED" } }, 403);
      if (url.endsWith(":commit")) { commits++; return jsonResponse({}); }
      const snapshot = structuredClone(url.includes("/availability/") ? raw.availability : raw.projects);
      if (url.includes(`/${moved}/`)) snapshot.updateTime = "2026-10-06T09:00:00Z";
      return jsonResponse(snapshot);
    }, async () => {
      const store = new ProjectDraftStore({ uid: "broker-one", token: "broker-token" });
      await assert.rejects(store.applyEdit(threeChanges()), (e: unknown) => e instanceof DraftStoreError && e.status === 409);
    });
    assert.equal(commits, 0);
  }
  let commits = 0;
  await mockFetch(url => {
    if (url.endsWith(":beginTransaction")) return jsonResponse({ error: { status: "PERMISSION_DENIED" } }, 403);
    if (url.endsWith(":commit")) { commits++; return jsonResponse({ error: { status: "FAILED_PRECONDITION" } }, 400); }
    return jsonResponse(url.includes("/availability/") ? raw.availability : raw.projects);
  }, async () => {
    await assert.rejects(new ProjectDraftStore({ uid: "broker-one", token: "broker-token" }).applyEdit(threeChanges()), (e: unknown) => e instanceof DraftStoreError && e.status === 409);
  });
  assert.equal(commits, 1);
});

test("applyEdit uses one atomic broker-token commit without a REST transaction and preserves existing Acres motion, loop and film on a sale", async () => {
  let draft = openEdit();
  const unit = draft.units.find(u => u.status === "available")!;
  draft = setUnits(draft, { mode: "merge", units: [{ ...unit, status: "sold" }] }).draft;
  let commits = 0, refreshed = 0;
  await mockFetch((url, init) => {
    assert.equal((init.headers as Record<string, string>).authorization, "Bearer broker-token");
    if (url.endsWith(":beginTransaction")) return jsonResponse({ error: { status: "PERMISSION_DENIED" } }, 403);
    if (url.endsWith(":commit")) {
      commits++;
      const body = JSON.parse(init.body as string);
      assert.equal("transaction" in body, false);
      assert.equal(body.writes.length, 2);
      assert.deepEqual(body.writes.map((w: { currentDocument: unknown }) => w.currentDocument), [{ updateTime: acres.projectUpdateTime }, { updateTime: acres.boardUpdateTime }]);
      const project = decodeFields(body.writes[0].update.fields);
      assert.deepEqual(project.motion, acres.project.motion);
      assert.deepEqual((project.motion as typeof acres.project.motion)!.loop, acres.project.motion!.loop);
      assert.deepEqual((project.motion as typeof acres.project.motion)!.films, acres.project.motion!.films);
      assert.equal("slug" in project, false);
      assert.equal(project.updatedBy, "broker-one");
      const board = decodeFields(body.writes[1].update.fields);
      assert.deepEqual(board.units, draft.units);
      return jsonResponse({ writeResults: [{ updateTime: "2026-10-06T09:00:00Z" }] });
    }
    assert.ok(!url.includes("transaction="));
    return jsonResponse(url.includes("/availability/") ? raw.availability : raw.projects);
  }, async () => {
    const diff = await new ProjectDraftStore({ uid: "broker-one", token: "broker-token" }, async () => { refreshed++; }).applyEdit(draft);
    assert.equal(diff.apartmentChanges.length, 1);
  });
  assert.equal(commits, 1); assert.equal(refreshed, 1);
});

test("assistant confirmation preserves the hidden-price switch and real office prices", async () => {
  const draft = openEdit(); draft.project.pricesHidden = true; draft.base!.project.pricesHidden = true;
  const published = structuredClone(raw.projects); published.fields.pricesHidden = { booleanValue: true };
  let commits = 0;
  await mockFetch((url, init) => {
    if (url.endsWith(":commit")) {
      commits++;
      const body = JSON.parse(init.body as string);
      const project = decodeFields(body.writes[0].update.fields);
      assert.equal(project.pricesHidden, true);
      assert.equal(project.pricePerSqmUsd, acres.project.pricePerSqmUsd);
      assert.deepEqual(decodeFields(body.writes[1].update.fields).units, acres.units);
      return jsonResponse({});
    }
    return jsonResponse(url.includes("/availability/") ? raw.availability : published);
  }, async () => {
    await new ProjectDraftStore({ uid: "broker-one", token: "token" }, async () => {}).applyEdit(draft);
  });
  assert.equal(commits, 1);
});

test("edit confirmation refuses owner mismatch, deleted apartments and motion mutation", async () => {
  const store = new ProjectDraftStore({ uid: "broker-one", token: "broker-token" });
  await assert.rejects(store.applyEdit({ ...openEdit(), ownerUid: "someone-else" }), /another broker/);
  const missing = openEdit(); missing.units = missing.units.slice(1);
  await assert.rejects(store.applyEdit(missing), /არსებული ბინები არ წაიშლება/);
  const motion = openEdit(); motion.project.motion = null;
  await assert.rejects(store.applyEdit(motion), /Motion is a developer step/);
  const prices = openEdit(); prices.project.pricesHidden = true;
  await assert.rejects(store.applyEdit(prices), /must preserve it unchanged/);
});

test("boardless edit checks the missing board and never creates one", async () => {
  const snapshot = structuredClone(acres);
  snapshot.units = []; snapshot.boardUpdateTime = null;
  const draft = setProjectFacts(startEdit(empty(), snapshot).draft, { handover: { year: 2030, quarter: 2 } }).draft;
  assert.deepEqual(draftDiff(draft).problems, []);
  let commits = 0, boardReads = 0;
  await mockFetch((url, init) => {
    if (url.endsWith(":beginTransaction")) return jsonResponse({ error: { status: "PERMISSION_DENIED" } }, 403);
    if (url.includes("/availability/")) { assert.ok(!url.includes("transaction=")); boardReads++; return jsonResponse({}, 404); }
    if (url.endsWith(":commit")) {
      commits++;
      const body = JSON.parse(init.body as string);
      assert.equal("transaction" in body, false);
      assert.equal(body.writes.length, 1);
      assert.ok(body.writes[0].update.name.includes("/projects/"));
      return jsonResponse({});
    }
    return jsonResponse(raw.projects);
  }, async () => {
    await new ProjectDraftStore({ uid: "broker-one", token: "token" }, async () => {}).applyEdit(draft);
  });
  assert.equal(commits, 1); assert.equal(boardReads, 1);
});

test("draft storage creates server timestamps, filters lists by owner and protects read/delete/update with versions", async () => {
  const draft = openEdit(), current = ownDoc(draft);
  let commits = 0;
  await mockFetch((url, init) => {
    if (url.endsWith(":runQuery")) {
      const body = JSON.parse(init.body as string);
      assert.equal(body.structuredQuery.where.fieldFilter.field.fieldPath, "ownerUid");
      assert.equal(body.structuredQuery.where.fieldFilter.value.stringValue, "broker-one");
      return jsonResponse([{ document: current }]);
    }
    if (url.endsWith(":commit")) {
      commits++;
      const w = JSON.parse(init.body as string).writes[0];
      if (w.delete) assert.deepEqual(w.currentDocument, { updateTime: current.updateTime });
      else if (w.currentDocument.exists === false) assert.deepEqual(w.updateTransforms.map((t: { fieldPath: string }) => t.fieldPath), ["createdAt", "updatedAt"]);
      else {
        assert.deepEqual(w.currentDocument, { updateTime: current.updateTime });
        assert.deepEqual(w.update.fields.createdAt, { timestampValue: draft.createdAt });
      }
      return jsonResponse({ writeResults: [{ updateTime: "2026-10-06T09:00:00Z" }] });
    }
    return jsonResponse(current);
  }, async () => {
    const store = new ProjectDraftStore({ uid: "broker-one", token: "broker-token" });
    assert.equal((await store.listOwn()).length, 1);
    await store.create({ slug: "new-project" });
    const applied = await store.apply(draft.id, current.updateTime, [{ name: "set_project_facts", input: { handover: { year: 2030, quarter: 2 } } }]);
    assert.equal(applied.applied, true);
    await store.deleteOwn(draft.id, current.updateTime);
    await assert.rejects(store.deleteOwn(draft.id, "stale"), (e: unknown) => e instanceof DraftStoreError && e.status === 409);
    await assert.rejects(store.apply(draft.id, "stale", [{ name: "ask_office", input: { id: "q", question: "What?" } }]), (e: unknown) => e instanceof DraftStoreError && e.status === 409);
  });
  assert.equal(commits, 3);
  await mockFetch(() => jsonResponse(ownDoc({ ...draft, ownerUid: "other" })), async () => {
    await assert.rejects(new ProjectDraftStore({ uid: "broker-one", token: "token" }).getOwn(draft.id), (e: unknown) => e instanceof DraftStoreError && e.status === 403);
  });
});

test("stored proposals from before the price switch still open without silently accepting malformed flags", async () => {
  const draft = openEdit();
  const stored = ownDoc(draft);
  const fields = decodeFields(stored.fields);
  delete (fields.project as Record<string, unknown>).pricesHidden;
  delete ((fields.base as Record<string, unknown>).project as Record<string, unknown>).pricesHidden;
  stored.fields = encodeFields(fields);
  await mockFetch(() => jsonResponse(stored), async () => {
    const loaded = await new ProjectDraftStore({ uid: "broker-one", token: "token" }).getOwn(draft.id);
    assert.equal(loaded.draft.project.pricesHidden, false);
    assert.equal(loaded.draft.base!.project.pricesHidden, false);
  });
  (fields.project as Record<string, unknown>).pricesHidden = "true";
  stored.fields = encodeFields(fields);
  await mockFetch(() => jsonResponse(stored), async () => {
    await assert.rejects(new ProjectDraftStore({ uid: "broker-one", token: "token" }).getOwn(draft.id), /Stored draft needs review/);
  });
});

test("refused batches do not partially persist and stale commit writes are never retried", async () => {
  const current = ownDoc(openEdit());
  let commits = 0;
  await mockFetch(url => {
    if (url.endsWith(":commit")) { commits++; return jsonResponse({ error: { status: "FAILED_PRECONDITION" } }, 400); }
    return jsonResponse(current);
  }, async () => {
    const store = new ProjectDraftStore({ uid: "broker-one", token: "token" });
    const refused = await store.apply("test-draft", current.updateTime, [
      { name: "set_project_facts", input: { floors: 8 } }, { name: "set_texts", input: { about: { ka: "Bad — text" } } },
    ]);
    assert.equal(refused.applied, false); assert.equal(refused.draft!.project.floors, 7); assert.equal(commits, 0);
    await assert.rejects(store.apply("test-draft", current.updateTime, [{ name: "set_project_facts", input: { floors: 8 } }]), (e: unknown) => e instanceof DraftStoreError && e.status === 409);
    assert.equal(commits, 1);
  });
});

test("1000-apartment new and edit drafts fit conservative Firestore document bound", () => {
  const draft = openEdit();
  draft.units = Array.from({ length: 1000 }, (_, i) => ({ ...acres.units[0], number: String(i + 1) }));
  draft.base!.units = structuredClone(draft.units);
  assert.doesNotThrow(() => assertDraftSize(draft));
  assert.doesNotThrow(() => assertDraftSize({ ...draft, kind: "new", base: null }));
  assert.throws(() => assertDraftSize({ ...draft, sourceFiles: ["x".repeat(850000)] }), (e: unknown) => e instanceof DraftStoreError && e.status === 413);
});

test("draft route authenticates first and has no live-save, publish or confirmation action", async () => {
  let lookups = 0, commits = 0;
  await mockFetch(url => {
    if (url.includes("identitytoolkit")) { lookups++; return jsonResponse({ users: [{ localId: "broker-one" }] }); }
    if (url.endsWith("/admins/broker-one")) return jsonResponse({});
    if (url.endsWith(":commit")) commits++;
    throw new Error(`Unexpected request: ${url}`);
  }, async () => {
    const unauthenticated = await route.GET(new Request("https://test/api/admin/drafts"));
    assert.equal(unauthenticated.status, 401); assert.equal(lookups, 0);
    for (const action of ["publish", "save", "applyEdit", "confirm"]) {
      const response = await route.POST(new Request("https://test/api/admin/drafts", { method: "POST", headers: { authorization: "Bearer token" }, body: JSON.stringify({ action }) }));
      assert.equal(response.status, 400);
    }
    assert.equal(commits, 0);
  });
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  assert.match(rules, /match \/projectDrafts\/\{draftId\}/);
  assert.match(rules, /resource.data.ownerUid == request.auth.uid/);
  assert.match(rules, /request.resource.data.createdAt == resource.data.createdAt/);
});
