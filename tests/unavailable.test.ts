import test from "node:test";
import assert from "node:assert/strict";
import {
  UNIT_STATUSES, availabilityRows, countsOf,
  parseAvailability, parseAvailabilitySheet, replaceAvailabilityUnit, statusOf,
  type AvailabilityUnit,
} from "../lib/availability";
import { chooseSheet, initialChoices, proposeWorkbook, reviewBoard } from "../lib/availability-import";
import { availabilityWorkbook } from "../components/admin/availability-template";
import { readXlsxWorkbook } from "../lib/xlsx-read";
import { parseAiExtraction, resolveAiBoard } from "../lib/ai-import";
import { blankProjectDoc, headlineOf, toProject } from "../lib/projects";
import { plansFromBoard, projectWithBoard } from "../lib/project-board";
import { createProjectDraft, getDraft } from "../lib/project-draft";
import { dispatchDraftTool } from "../lib/project-draft-tools";
import { resolveItems, type SelectionItem } from "../lib/selections";
import { ASSISTANT_SYSTEM, OFFICE_RULES } from "../lib/assistant/prompt";
import { AI_SYSTEM } from "../lib/ai-import-server";
import { dict } from "../lib/dictionary";
import { locales, pick } from "../lib/i18n";

// Unreleased stock must survive every proposal boundary without becoming a
// sale or an advertised minimum. No model, database or network is involved.
const unit = (extra: Partial<AvailabilityUnit> = {}): AvailabilityUnit => ({
  block: "A", number: "406", floor: 4, plan: "Studio", areaSqm: 40,
  priceUsd: 80000, status: "available", views: [], ...extra,
});
const words = ["NOT AVAILABLE", "not available", "ხელმისაწვდომი არ არის", "მიუწვდომელი", "недоступно"];

test("developer words become unavailable in strict sheets and free workbooks without a question", async () => {
  for (const word of words) {
    assert.equal(statusOf(word), "unavailable");
    const rows = availabilityRows([unit()]); rows[1][7] = word;
    const strict = parseAvailabilitySheet(rows);
    assert.deepEqual(strict.problems, []);
    assert.equal(strict.units[0].status, "unavailable");
    const sheet = { name: "NEXT", hidden: false, rows, dates: new Set<string>(), colouredRows: new Set<number>(), merges: [] };
    const free = proposeWorkbook([sheet], [chooseSheet(sheet)]);
    assert.deepEqual(free.issues, []);
    assert.equal(free.units[0].status, "unavailable");
  }
  const board = UNIT_STATUSES.map((status, i) => unit({ number: String(i + 1), status }));
  const sheets = await readXlsxWorkbook(availabilityWorkbook(board, ["Studio"]));
  assert.deepEqual(proposeWorkbook(sheets, initialChoices(sheets)).units, board);
  // The example contains the fourth status but remains excluded on upload.
  assert.equal(parseAvailabilitySheet(sheets[2].rows).units.at(-1)?.status, "unavailable");
  assert.ok(sheets[1].rows.flat().some(value => typeof value === "string" && value.includes("გაყიდვაში ჯერ არ გამოუშვია")));
});

test("stored and directly edited unreleased stock stays separate from sold and from old documents", () => {
  const old = [unit(), unit({ number: "2", status: "reserved" }), unit({ number: "3", status: "sold" })];
  assert.deepEqual(parseAvailability({ units: old, updatedAt: null })?.units, old);
  const candidate = unit({ status: "unavailable" });
  const changed = replaceAvailabilityUnit(old, old[0], candidate);
  assert.equal(changed.error, undefined);
  assert.deepEqual(parseAvailability({ units: changed.units })?.units, changed.units);
  assert.deepEqual(countsOf(changed.units!), { available: 0, reserved: 1, sold: 1, unavailable: 1, total: 3 });
  const review = reviewBoard(old, changed.units!);
  assert.equal(review.changed.length, 1);
  assert.equal(review.blocks[0].sold, 1);
  assert.equal(review.blocks[0].unavailable, 1);
});

test("compact and ordinary reader proposals accept unavailable without a blank-status question", () => {
  const source = { file: "NEXT.pdf", sheet: "", page: 1, row: 0 };
  const parsed = parseAiExtraction({ records: [{ kind: "page", data: JSON.stringify({
    source, layouts: ["სტუდიო"], totalRows: 1, rows: [["A", 4, "406", 0, 40, 80000, "u"]],
  }) }] }, [{ id: "next", name: "NEXT.pdf" }]);
  assert.deepEqual(parsed.issues, []);
  assert.equal(parsed.units[0].status, "unavailable");
  assert.equal(parsed.units[0].blankStatus, false);
  assert.deepEqual(resolveAiBoard(parsed).questions, []);
  const raw = parseAiExtraction({ units: [{ ...unit({ status: "unavailable" }), source, priceOptions: [], blankStatus: false }],
    facts: [], drawings: [], mappings: [], questions: [], missing: [] }, [{ id: "next", name: "NEXT.pdf" }]);
  assert.deepEqual(raw.issues, []);
  assert.equal(raw.units[0].status, "unavailable");
  for (const prompt of [ASSISTANT_SYSTEM, OFFICE_RULES.join("\n"), AI_SYSTEM]) {
    for (const word of words) assert.ok(prompt.includes(word));
    assert.doesNotMatch(prompt, /not available or grey are sold/);
  }
});

test("assistant tool dispatch and row filters retain unavailable; only free stock sets headline figures", async () => {
  const empty = createProjectDraft({ id: "unavailable-test", ownerUid: "test-owner", slug: "test-project", now: "2026-10-08T10:00:00Z" });
  const rows = [unit({ number: "1", areaSqm: 60, priceUsd: 120000 }),
    unit({ number: "2", areaSqm: 10, priceUsd: 1, status: "unavailable" }),
    unit({ number: "3", plan: "Not released", areaSqm: 5, priceUsd: 1, status: "unavailable" })];
  const result = await dispatchDraftTool(empty, { name: "set_units", input: { mode: "replace", units: rows } },
    { getProject: async () => { throw new Error("Unexpected project read"); }, listProjects: async () => [] });
  assert.deepEqual(result.result.refused, []);
  assert.equal(getDraft(result.draft, { rows: true, status: "unavailable" }).result.summary?.units?.length, 2);
  assert.deepEqual(headlineOf(plansFromBoard([], rows)), { priceUsd: 120000, minAreaSqm: 60 });
  assert.deepEqual(headlineOf(plansFromBoard([], rows.map(row => ({ ...row, status: "unavailable" })))), { priceUsd: 0, minAreaSqm: 0 });
});

test("public and VIP selection paths show unreleased board groups neutrally while manual sold plans stay sold", () => {
  for (const visibility of ["public", "vip"] as const) {
    const doc = { ...blankProjectDoc(), slug: "test-project", visibility };
    const project = toProject(projectWithBoard(doc, { units: [unit({ status: "unavailable" })], updatedAt: null }));
    const item: SelectionItem = { projectSlug: project.slug, planId: project.plans[0].id, note: "", snapshot: {
      projectName: "Test", planName: "Studio", areaSqm: 40, priceFromUsd: 80000,
    } };
    assert.equal(resolveItems({ items: [item] }, [project])[0].state, "unavailable");
    assert.equal(project.priceUsd, 0); assert.equal(project.minAreaSqm, 0);
    const manual = { ...project, plans: project.plans.map(plan => ({ ...plan, boardPlan: undefined })) };
    assert.equal(resolveItems({ items: [item] }, [manual])[0].state, "soldOut");
  }
  for (const locale of locales) assert.ok(pick(dict.availability.status.unavailable, locale));
  assert.equal(pick(dict.availability.status.unavailable, "ka"), "მიუწვდომელი");
  assert.equal(pick(dict.availability.status.unavailable, "en"), "Not available");
});
