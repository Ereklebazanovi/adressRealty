import {
  addLayoutImages, addPhotos, askOffice, boardIssues, draftSummary, getDraft, getProject, listProjects,
  resolveQuestion, setPlanNames, setProjectFacts, setTexts, setUnits, startEdit, toolResult,
  type ProjectDraft, type ProjectSnapshot, type ToolOutcome,
} from "./project-draft";
import { UNIT_STATUSES, UNIT_VIEWS } from "./availability";
import { validateProposedBoard } from "./availability-import";
import type { AvailabilityUnit } from "./availability";
import { ALL_AMENITIES, ALL_IMAGE_KINDS, ALL_STATUSES, ALL_PLAN_BADGES } from "./projects";
import { locales } from "./i18n";

/**
 * The model receives the same schemas the dispatcher enforces. Unknown keys
 * are refused at every depth, so an edited project's link, confirmed flag or save action
 * cannot slip through a typed cast. This module has no model dependency.
 */
type Schema = {
  description?: string;
  type?: "object" | "array" | "string" | "number" | "integer" | "null" | "boolean";
  properties?: Record<string, Schema>; required?: string[]; additionalProperties?: false;
  items?: Schema; enum?: readonly unknown[]; anyOf?: Schema[];
  minLength?: number; maxLength?: number; minItems?: number; maxItems?: number;
  minimum?: number; maximum?: number; pattern?: string;
};
const text = (maxLength: number, minLength = 0): Schema => ({ type: "string", maxLength, minLength });
const object = (properties: Record<string, Schema>, required: string[] = Object.keys(properties)): Schema => ({ type: "object", properties, required, additionalProperties: false });
const array = (items: Schema, maxItems: number, minItems = 0): Schema => ({ type: "array", items, maxItems, minItems });
const nullable = (schema: Schema): Schema => ({ anyOf: [schema, { type: "null" }] });
const localized = (required = ["ka"]): Schema => object(Object.fromEntries(locales.map(l => [l, text(4000)])), required);
const slug = { ...text(80, 1), pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" } as Schema;
const unit = object({ block: text(20), number: text(20, 1), floor: { type: "number" }, areaSqm: { type: "number" }, plan: text(60),
  priceUsd: nullable({ type: "number" }), status: { type: "string", enum: UNIT_STATUSES }, views: array({ type: "string", enum: UNIT_VIEWS }, 6) });
const questionId = { ...text(80, 1), pattern: "^[A-Za-z0-9_-]+$" } as Schema;
// Rows are opt-in and bounded: repeating a whole tower on every tool call
// consumed more context than the broker's actual change.
const rowQuery = { rows: { type: "boolean" } as Schema, block: text(20), number: text(20), plan: text(60),
  status: { type: "string", enum: UNIT_STATUSES } as Schema,
  offset: { type: "integer", minimum: 0, maximum: 1500 } as Schema,
  limit: { type: "integer", minimum: 1, maximum: 50 } as Schema };

export const PROJECT_DRAFT_TOOLS = [
  { name: "list_projects", description: "Read all projects visible to this broker, with counts, available from-price and missing content.", input_schema: object({}) },
  { name: "get_project", description: "Read a published summary. Request rows:true with optional filters and offset for at most 50 apartments. Never modifies a draft.", input_schema: object({ slug, ...rowQuery }, ["slug"]) },
  { name: "start_edit", description: "Snapshot one readable project into an empty draft for the same slug. Never changes live content.", input_schema: object({ slug }) },
  { name: "get_draft", description: "Read facts, counts, plans, media, questions and problems. Rows omitted by default; rows:true returns at most 50 filtered apartments, paginated by offset.", input_schema: object(rowQuery, []) },
  { name: "set_project_facts", description: "Propose facts, parking totals, and a name-derived slug for new projects only. Name and developer retain the Latin-script string model. Edit slugs, motion and visibility cannot change.",
    input_schema: object({ slug, name: text(120), developer: text(120), location: localized([...locales]), district: localized([...locales]),
      status: { type: "string", enum: ALL_STATUSES }, handover: nullable(object({ year: { type: "integer", minimum: 2000, maximum: 2100 }, quarter: { type: "integer", minimum: 1, maximum: 4 } })),
      floors: { type: "integer", minimum: 0, maximum: 300 }, amenities: array({ type: "string", enum: ALL_AMENITIES }, ALL_AMENITIES.length),
      mapQuery: { ...text(200), description: "The building's exact street address, latitude/longitude or Plus Code from supplied evidence or office words. Never just its district, city, country, a guessed project-name search or a sales-office address. Leave empty when unknown; preserve an existing edit pin unless correcting it from evidence." }, pricePerSqmUsd: { type: "integer", minimum: 0, maximum: 1_000_000_000 },
      parking: nullable(object({ spaces: { type: "integer", minimum: 0, maximum: 10_000 }, areaSqm: { type: "number", minimum: 0, maximum: 1000 }, priceUsd: { type: "integer", minimum: 0, maximum: 10_000_000 } })) }, []) },
  { name: "set_texts", description: "Propose about, highlight (payment terms as prose, only when a source or the office states them), and image alt. Georgian is required; always supply all five locales, translated faithfully. Copy rules apply in every language.",
    input_schema: object({ about: localized(), highlight: localized(), imageAlt: localized() }, []) },
  { name: "set_units", description: "Replace or merge canonical apartment rows by block and number. A replacement with omitted apartments requires missing: keep or sold. Never deletes apartments.",
    input_schema: object({ mode: { type: "string", enum: ["merge", "replace"] }, units: array(unit, 1500, 1), missing: { type: "string", enum: ["keep", "sold"] }, sourceFiles: array(text(200, 1), 100), fileName: text(200) }, ["mode", "units"]) },
  { name: "set_plan_names", description: "Propose five-language display names, plan badges and a type picture for board-derived groups; stable ids and omitted badges are preserved.",
    input_schema: object({ plans: array(object({ boardPlan: text(60, 1), name: localized([...locales]), planImage: text(600), badges: array({ type: "string", enum: ALL_PLAN_BADGES }, ALL_PLAN_BADGES.length), id: { type: "string", pattern: "^[a-z0-9]{8}$" } }, ["boardPlan", "name", "planImage"]), 60, 1) }) },
  { name: "add_photos", description: "Add uploaded Cloudinary photos, optionally choose the main photo. Access must match public/VIP.",
    input_schema: object({ photos: array(object({ src: text(600, 1), kind: { type: "string", enum: ALL_IMAGE_KINDS } }), 200), main: text(600, 1) }, ["photos"]) },
  { name: "add_layout_images", description: "Add area/block examples or propose apartment numbers with printed_label evidence. Tools cannot confirm numbers.",
    input_schema: object({ drawings: array(object({ image: text(600, 1), areaSqm: nullable({ type: "number" }), block: text(20), number: text(200), printed_label: text(600, 1) }, ["image", "areaSqm", "block", "number"]), 200, 1) }) },
  { name: "ask_office", description: "Ask only about a fact that blocks publication and is in no source, at most three short questions per reply. A question does not block confirmation itself; the missing fact does. Omit doubtful optional figures with a short explanation; describe inconsistent payment arithmetic in general prose instead of asking.", input_schema: object({ id: questionId, question: text(1000, 1) }) },
  { name: "resolve_question", description: "Record the office's answer as an exact excerpt of their latest message. Recording changes no fact: in the same turn apply the answer with set_project_facts, set_texts or set_units. Never confirms drawing numbers.", input_schema: object({ id: questionId, answer: text(2000, 1) }) },
] as const;

export type DraftToolName = typeof PROJECT_DRAFT_TOOLS[number]["name"];
export type DraftToolCall = { name: DraftToolName; input: unknown };
export type DraftToolContext = {
  listProjects(): Promise<ProjectSnapshot[]>;
  getProject(slug: string): Promise<ProjectSnapshot>;
};
export const DRAFT_MUTATION_TOOLS = new Set<string>(["start_edit", "set_project_facts", "set_texts", "set_units", "set_plan_names", "add_photos", "add_layout_images", "ask_office", "resolve_question"]);

function schemaProblems(schema: Schema, value: unknown, path = "input"): string[] {
  if (schema.anyOf) return schema.anyOf.some(s => !schemaProblems(s, value, path).length) ? [] : [`${path}: invalid value.`];
  if (schema.enum && !schema.enum.includes(value)) return [`${path}: unknown value.`];
  if (schema.type === "null") return value === null ? [] : [`${path}: expected null.`];
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [`${path}: expected object.`];
    const raw = value as Record<string, unknown>;
    return [...(schema.required ?? []).filter(k => !(k in raw)).map(k => `${path}.${k}: required.`),
      ...Object.keys(raw).flatMap(k => !schema.properties?.[k] ? [`${path}.${k}: unsupported property.`] : schemaProblems(schema.properties[k], raw[k], `${path}.${k}`))].slice(0, 5);
  }
  if (schema.type === "array") {
    if (!Array.isArray(value)) return [`${path}: expected array.`];
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) return [`${path}: invalid item count.`];
    return value.flatMap((v, i) => schemaProblems(schema.items!, v, `${path}[${i}]`)).slice(0, 5);
  }
  if (schema.type === "string") return typeof value !== "string" || value.trim().length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? Infinity) || (schema.pattern && !new RegExp(schema.pattern).test(value)) ? [`${path}: invalid string.`] : [];
  if (schema.type === "boolean") return typeof value === "boolean" ? [] : [`${path}: expected boolean.`];
  if (schema.type === "number" || schema.type === "integer") return typeof value !== "number" || !Number.isFinite(value) || (schema.type === "integer" && !Number.isInteger(value)) || value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity) ? [`${path}: invalid number.`] : [];
  return [];
}

export async function dispatchDraftTool(draft: ProjectDraft, call: DraftToolCall, context?: DraftToolContext): Promise<ToolOutcome> {
  const definition = PROJECT_DRAFT_TOOLS.find(t => t.name === call?.name);
  if (!definition) return toolResult(draft, [], ["Unknown tool. There is no publish, save or delete tool."]);
  const invalid = schemaProblems(definition.input_schema, call.input);
  if (invalid.length) {
    // A bad apartment value still gets the board reader's grouped diagnosis,
    // rather than the first five of hundreds of schema paths. Extra keys on
    // otherwise valid rows continue to fail the strict schema boundary.
    const rows = (call.input as { units?: unknown } | null)?.units;
    if (call.name === "set_units" && Array.isArray(rows) && !validateProposedBoard(rows)) return toolResult(draft, [], boardIssues(rows as AvailabilityUnit[]));
    return toolResult(draft, [], invalid);
  }
  // Each cast follows the exact schema above; unknown runtime input is never
  // handed directly to a parser which would silently discard a bad field.
  const input = call.input as Record<string, unknown>;
  switch (call.name) {
    case "list_projects": return context ? listProjects(draft, { projects: await context.listProjects() }) : toolResult(draft, [], ["Broker read context required."]);
    case "get_project": return context ? getProject(draft, await context.getProject(input.slug as string), input) : toolResult(draft, [], ["Broker read context required."]);
    case "start_edit": {
      return context ? startEdit(draft, await context.getProject(input.slug as string)) : toolResult(draft, [], ["Broker read context required; VIP access must be checked by Firestore."]);
    }
    case "get_draft": return getDraft(draft, input);
    case "set_project_facts": return setProjectFacts(draft, input as Parameters<typeof setProjectFacts>[1]);
    case "set_texts": return setTexts(draft, input as Parameters<typeof setTexts>[1]);
    case "set_units": {
      const outcome = setUnits(draft, input as Parameters<typeof setUnits>[1]);
      // The model's Downtown reply miscounted A/C despite an exact 85-row
      // board. Give it the validated whole-board counts after each mutation,
      // including retained rows, without paying for another summary read.
      if (outcome.result.ok) outcome.result.summary = draftSummary(outcome.draft);
      return outcome;
    }
    case "set_plan_names": return setPlanNames(draft, input as Parameters<typeof setPlanNames>[1]);
    case "add_photos": return addPhotos(draft, input as Parameters<typeof addPhotos>[1]);
    case "add_layout_images": return addLayoutImages(draft, input as Parameters<typeof addLayoutImages>[1]);
    case "ask_office": return askOffice(draft, input as Parameters<typeof askOffice>[1]);
    case "resolve_question": return resolveQuestion(draft, input as Parameters<typeof resolveQuestion>[1]);
  }
}
