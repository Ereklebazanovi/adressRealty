import { AVAILABILITY_COLUMNS, availabilityRows, parseAvailabilitySheet, sameUnit, type AvailabilityUnit, type UnitStatus } from "./availability";
import { unitIdentity, type ImportIssue, type ProposedBoard, type SheetChoice } from "./availability-import";
import { parseLayoutImages } from "./layout-images";
import { ALL_AMENITIES, ALL_STATUSES, blankProjectDoc, parseProjectDoc, parseLocalized, type ProjectDoc } from "./projects";
import { pick, sourceLocale } from "./i18n";
import { amenityLabels, statusLabels, type Amenity, type ProjectStatus } from "./data";
import { expandCompactPage } from "./ai-import-compact";

/**
 * A paid reader has no writer. Its result is untrusted evidence, like a
 * developer workbook; the ordinary parsers and review still own publication.
 * Source references stay alongside the proposal, never in public documents.
 */
export const AI_IMPORT_MODEL = "claude-opus-5-5";
export const AI_IMPORT_CAP_USD = 3;
export const AI_BODY_BYTES = 4_000_000; // Margin below Vercel's 4.5 MB, including base64.
export const AI_MAX_PARTS = 24;
export const AI_MAX_OUTPUT = 32_768;
export type ImportSource = { file: string; sheet: string; page: number; row: number };
export type PackagePart = { id: string; fileId: string; name: string; kind: "text" | "pdf" | "image"; data: string; mediaType: "text/plain" | "application/pdf" | "image/jpeg"; page: number; rows: number; tableLike?: boolean; expectedRows?: number };
export type AiUsage = { input_tokens: number; output_tokens: number; cache_creation_input_tokens: number; cache_read_input_tokens: number;
  cache_creation?: { ephemeral_1h_input_tokens: number; ephemeral_5m_input_tokens: number } | null };
export const emptyUsage = (): Omit<AiUsage, "cache_creation"> => ({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 });
/** Fifths of a microdollar retain even a single prompt-cache read token. */
export function usageMicroUsd(usage: AiUsage) {
  // The aggregate creation count includes both TTLs. Add only the 1-hour
  // surcharge, rather than charging its tokens twice; older receipts have
  // no breakdown and retain their original 5-minute price.
  const hour = Math.min(usage.cache_creation_input_tokens, usage.cache_creation?.ephemeral_1h_input_tokens ?? 0);
  return (usage.input_tokens * 20 + usage.output_tokens * 100 + usage.cache_creation_input_tokens * 25 + hour * 15 + usage.cache_read_input_tokens) / 5;
}
export function maxCostMicroUsd(input: number, output: number) {
  // Counting is an estimate. Charge every input at the 5-minute cache-write
  // rate and reserve 15% plus schema overhead, with all thinking/output used.
  return Math.ceil((Math.ceil(input * 1.15) + 1024) * 5 + output * 20);
}
export type AiUnit = AvailabilityUnit & { source: ImportSource; priceOptions: { label: string; priceUsd: number | null }[]; blankStatus: boolean };
export type AiFact = { field: string; value: string; source: ImportSource };
export type AiDrawing = { fileId: string; page: number; areaSqm: number | null; block: string; printedNumbers: string[]; evidence: string; source: ImportSource };
export type AiQuestion = { id: string; prompt: string; options: { label: string; value: string }[]; field: "priceUsd" | "status" | "plan" | "other"; identities: string[] };
export type AiMapping = { fileId: string; sheet: string; headerRow: number; columns: { field: string; column: number }[]; grouping: SheetChoice["grouping"]; defaultBlock: string; excludedRows: number[] };
export type AiExtraction = { units: AiUnit[]; facts: AiFact[]; drawings: AiDrawing[]; mappings: AiMapping[]; questions: AiQuestion[]; missing: string[]; issues: ImportIssue[] };
export type AiProposal = { extraction: AiExtraction; board: ProposedBoard; questions: AiQuestion[]; facts: Partial<ProjectDoc>; factSources: AiFact[]; drawings: AiDrawing[]; missing: string[] };
export const emptyExtraction = (): AiExtraction => ({ units: [], facts: [], drawings: [], mappings: [], questions: [], missing: [], issues: [] });

const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const str = { type: "string" };
const arr = (items: unknown) => ({ type: "array", items });
// One stable schema lets extraction and reconciliation reuse the system cache.
// A full nested union of apartments, mappings, facts and drawings exceeded
// Anthropic's grammar limit twice in live validation, even without enums.
// A small record envelope compiles; each JSON data record is then validated
// against exactly the same domain parsers below, without relaxing a field.
export const AI_EXTRACTION_SCHEMA = obj({
  records: arr(obj({ kind: str, data: str })),
});

const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const short = (value: unknown, max = 400) => typeof value === "string" ? value.trim().slice(0, max) : "";
function sourceOf(value: unknown, allowedFiles: readonly string[]): ImportSource | null {
  const raw = record(value);
  if (!allowedFiles.includes(short(raw.file, 200))) return null;
  if (![raw.page, raw.row].every(v => typeof v === "number" && Number.isInteger(v) && v >= 0)) return null;
  if (!(Number(raw.page) > 0 || (short(raw.sheet) && Number(raw.row) > 0))) return null;
  return { file: short(raw.file, 200), sheet: short(raw.sheet, 200), page: Number(raw.page), row: Number(raw.row) };
}
export const sourceText = (s: ImportSource) => `${s.file} · ${s.page ? `გვერდი ${s.page}` : `${s.sheet} · რიგი ${s.row}`}`;
export function parseAiExtraction(value: unknown, files: readonly { id: string; name: string }[], expectedRows?: number): AiExtraction {
  let raw = record(value);
  const out = emptyExtraction(), names = files.map(f => f.name);
  let compact = false, mismatchedCount = false;
  const problem = (message: string, s?: ImportSource | null) => out.issues.push({ sheet: s ? sourceText(s) : "ფაილები", row: s?.row ?? 0, field: "row", message });
  if (Array.isArray(raw.records)) {
    const decoded: Record<string, unknown[]> = {units:[],facts:[],drawings:[],mappings:[],questions:[],missing:[]};
    const kinds: Record<string,string> = {unit:"units",fact:"facts",drawing:"drawings",mapping:"mappings",question:"questions",missing:"missing"};
    for (const entry of raw.records.slice(0, 2000)) {
      const r=record(entry), field=kinds[String(r.kind)];
      try {
        if(typeof r.data!=="string") throw new Error();
        if(r.kind==="page") {
          compact=true;const page=JSON.parse(r.data),units=expandCompactPage(page);
          mismatchedCount ||= page.totalRows!==units.length;decoded.units.push(...units);
        }
        else { if(!field) throw new Error();decoded[field].push(JSON.parse(r.data)); }
      }
      catch { problem(r.kind==="page" ? "გვერდის ბინები სრულად ვერ წავიკითხეთ." : "წაკითხული ჩანაწერი ვერ შემოწმდა და არ მიგვიღია."); }
    }
    raw=decoded;
  }
  if (!Array.isArray(raw.units) || !Array.isArray(raw.facts) || !Array.isArray(raw.drawings) || !Array.isArray(raw.mappings) || !Array.isArray(raw.questions) || !Array.isArray(raw.missing)) problem("წაკითხული შედეგის ფორმა არასწორია. თავიდან წაიკითხეთ ფაილი.");
  const beforeUnits=out.issues.length;
  for (const entry of list(raw.units).slice(0, 1501)) {
    const u = record(entry), s = sourceOf(u.source, names);
    const unit = { block: u.block, floor: u.floor, number: u.number, plan: u.plan, areaSqm: u.areaSqm, priceUsd: u.priceUsd === -1 ? null : u.priceUsd, views: u.views, status: u.status } as AvailabilityUnit;
    try {
      const parsed = parseAvailabilitySheet(availabilityRows([unit]));
      // Use the workbook reader's existing numeric precision. A valid $x.50
      // price rounds to whole dollars there; it is not a malformed apartment.
      const normalised={...unit,priceUsd:typeof unit.priceUsd==="number" ? Math.round(unit.priceUsd) : unit.priceUsd};
      if (!s || parsed.problems.length || !sameUnit(parsed.units[0], normalised)) { problem("ბინის მონაცემი არასწორია ან წყარო აკლია; რიგი არ მიგვიღია.", s); continue; }
      const prices = list(u.priceOptions).map(record).filter(p => short(p.label) && (p.priceUsd === null || p.priceUsd === -1 || (typeof p.priceUsd === "number" && Number.isInteger(p.priceUsd) && p.priceUsd > 0 && p.priceUsd <= 100_000_000))).map(p => ({ label: short(p.label), priceUsd: p.priceUsd === -1 ? null : p.priceUsd as number | null }));
      if (prices.length !== list(u.priceOptions).length) {problem("ერთ-ერთი შემოთავაზებული ფასი არასწორია.", s);continue;}
      out.units.push({ ...parsed.units[0], source: s, priceOptions: prices, blankStatus: u.blankStatus === true });
    } catch { problem("ბინის მონაცემი ვერ შემოწმდა; რიგი არ მიგვიღია.", s); }
  }
  // A compact table must pass as a whole. Silently accepting 99 valid rows
  // after rejecting its 100th would disguise the same paid-data loss.
  // Selectable source text can independently count numbered table rows. The
  // model sometimes reports the last apartment number instead of row count
  // when numbering has gaps. Prefer a verified source count; on scans, keep
  // the usable rows but explicitly fail the part if its own count disagrees.
  if((expectedRows!==undefined && out.units.length!==expectedRows) || (compact && (out.units.length!==list(raw.units).length || out.issues.length!==beforeUnits || new Set(out.units.map(unitIdentity)).size!==out.units.length || (expectedRows===undefined && mismatchedCount)))) problem("გვერდის ბინები სრულად ვერ წავიკითხეთ.");
  for (const entry of list(raw.facts).slice(0, 100)) {
    const f = record(entry), s = sourceOf(f.source, names);
    const value = typeof f.value === "number" ? String(f.value) : f.value && typeof f.value === "object" && ["handover","amenities"].includes(String(f.field)) ? JSON.stringify(f.value) : f.value;
    if (!s || !short(f.field) || !short(value, 4000)) { problem("პროექტის ფაქტს წყარო ან მნიშვნელობა აკლია.", s); continue; }
    const text = short(value, 4000);
    if (/—|boutique|ბუტიკ|бутик|\bлот\b|ლოტი/i.test(text)) { problem("შემოთავაზებული ტექსტი სააგენტოს სიტყვებს არ შეესაბამება.", s); continue; }
    const fact={ field: short(f.field, 40), value: text, source: s };
    if(Object.keys(proposedFacts([fact],out.issues)).length) out.facts.push(fact);
  }
  for (const entry of list(raw.drawings).slice(0, 200)) {
    const d = record(entry), s = sourceOf(d.source, names);
    if (!s || !files.some(f => f.id === d.fileId)) { problem("ნახაზის წყარო ვერ დადასტურდა.", s); continue; }
    const evidence = short(d.evidence, 600);
    const numbers = list(d.printedNumbers).filter((n): n is string => typeof n === "string" && n.length > 0 && n.length <= 20);
    // Filename, nearest area and a reconciliation guess are not evidence.
    // A broker must confirm the visible label before these numbers are used.
    const printed=(n:string)=>new RegExp(`(^|[^A-Za-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}($|[^A-Za-z0-9])`,"i").test(evidence);
    if (numbers.length && (!evidence || !numbers.every(printed))) { problem("ნახაზზე დაბეჭდილი ნომერი ვერ დადასტურდა. ნომრები გამოვტოვეთ.", s); numbers.length = 0; }
    const area = d.areaSqm === 0 ? null : d.areaSqm;
    const parsed = parseLayoutImages([{ image: "https://proposal.invalid/drawing", areaSqm: area, block: d.block, number: numbers.join(", ") }])[0];
    if ((area !== null && parsed.areaSqm !== area) || parsed.block !== d.block || parsed.number !== numbers.join(", ")) { problem("ნახაზის ფართი ან ბლოკი არასწორია.", s); continue; }
    out.drawings.push({ fileId: short(d.fileId), page: Number(d.page) || s.page, areaSqm: parsed.areaSqm, block: parsed.block, printedNumbers: numbers, evidence, source: s });
  }
  for (const entry of list(raw.mappings).slice(0, 100)) {
    const m = record(entry);
    if (!files.some(f => f.id === m.fileId) || !short(m.sheet) || !Number.isInteger(m.headerRow) || Number(m.headerRow) < 0 || !["layout", "bedrooms", "single", ""].includes(String(m.grouping))) { problem("ცხრილის სვეტები ვერ შემოწმდა."); continue; }
    const columns = list(m.columns).map(record).filter(c => ["block", "building", "floor", "number", "plan", "bedrooms", "area", "price", "view", "status"].includes(String(c.field)) && Number.isInteger(c.column) && Number(c.column) >= -1 && Number(c.column) < 100);
    if (columns.length !== list(m.columns).length) problem("ცხრილის ერთ-ერთი სვეტი არასწორია.");
    out.mappings.push({ fileId: String(m.fileId), sheet: short(m.sheet), headerRow: Number(m.headerRow), columns: columns.map(c => ({ field: String(c.field), column: Number(c.column) })), grouping: m.grouping as SheetChoice["grouping"], defaultBlock: short(m.defaultBlock, 20), excludedRows: list(m.excludedRows).filter((r): r is number => typeof r === "number" && Number.isInteger(r) && r >= 0 && r < 10000) });
  }
  for (const entry of list(raw.questions).slice(0, 50)) {
    const q = record(entry), options = list(q.options).map(record).filter(o => short(o.label) && short(o.value));
    if (!short(q.prompt) || options.length < 2 || !["priceUsd", "status", "plan", "other"].includes(String(q.field))) { problem("წაკითხვას დარჩა საკითხი, რომელსაც არჩევანი აკლია."); continue; }
    out.questions.push({ id: short(q.id, 100), prompt: short(q.prompt), options: options.map(o => ({ label: short(o.label), value: short(o.value) })), field: q.field as AiQuestion["field"], identities: list(q.identities).filter((v): v is string => typeof v === "string") });
  }
  out.missing = list(raw.missing).filter((v): v is string => typeof v === "string" && !!v.trim()).slice(0, 100).map(v => v.slice(0, 1000));
  return out;
}

/** The project parser must not silently turn an invalid proposed fact into a default. */
export function proposedFacts(facts: readonly AiFact[], issues: ImportIssue[]): Partial<ProjectDoc> {
  const result: Partial<ProjectDoc> = {};
  for (const f of facts) {
    let value: unknown = f.value;
    if (["location", "district", "about", "highlight"].includes(f.field)) value = parseLocalized({ [sourceLocale]: f.value });
    if (f.field === "floors") value = Number(f.value);
    if (["handover", "amenities"].includes(f.field)) { try { value = JSON.parse(f.value); } catch { value = undefined; } }
    const parsed = parseProjectDoc("", { ...blankProjectDoc(), [f.field]: value });
    const actual = parsed[f.field as keyof ProjectDoc];
    const valid = ["name", "developer", "location", "district", "about", "highlight", "floors", "handover", "amenities", "status"].includes(f.field)
      && value !== undefined && JSON.stringify(actual) === JSON.stringify(value)
      && (f.field !== "floors" || Number(value) > 0)
      && (f.field !== "amenities" || (Array.isArray(value) && value.every(v => ALL_AMENITIES.includes(v))))
      && (f.field !== "status" || ALL_STATUSES.includes(value as ProjectDoc["status"]));
    if (valid) Object.assign(result, { [f.field]: actual });
    else issues.push({ sheet: sourceText(f.source), row: f.source.row, field: f.field, message: "ფაქტი ვერ შემოწმდა და მონახაზში არ ჩაგვისვამს.", value: f.value });
  }
  return result;
}

/** Deterministic questions survive even when reconciliation tries to pick a price. */
export function resolveAiBoard(extraction: AiExtraction, answers: Record<string, string> = {}): { board: ProposedBoard; questions: AiQuestion[] } {
  const board: ProposedBoard = { units: [], sources: [], warnings: [], issues: [...extraction.issues] }, questions: AiQuestion[] = [];
  const groups = new Map<string, AiUnit[]>();
  for (const u of extraction.units) { const id = unitIdentity(u); groups.set(id, [...(groups.get(id) ?? []), u]); }
  const add = (q: AiQuestion) => { if (!questions.some(v => v.id === q.id)) questions.push(q); };
  const redundant = (q: AiQuestion) =>
    (q.field === "priceUsd" && extraction.units.some(u => q.options.every(o => u.priceOptions.some(p => p.label === o.value))))
    || (q.field === "status" && extraction.units.some(u => u.blankStatus)
      && (q.identities.length ? q.identities.every(id => extraction.units.some(u => u.blankStatus && unitIdentity(u) === id)) : /ცარიელ|blank|empty|пуст|boş/i.test(q.prompt))
      && q.options.every(o => ["available", "reserved", "sold"].includes(o.value)));
  for (const [identity, candidates] of groups) {
    let u = candidates[0];
    if (candidates.some(v => !sameUnit(v, u))) {
      const options = [...new Set(candidates.map(v => v.source.file))].map(file => ({ label: file, value: file }));
      const id = `conflict:${options.map(o => o.value).sort().join("|")}`;
      if (options.length > 1) { add({ id, prompt: "ფაილებში ბინის მონაცემები განსხვავდება. რომელი ფაილის მონაცემებით გავაგრძელოთ?", options, field: "other", identities: [] }); u = candidates.find(v => v.source.file === answers[id]) ?? u; }
      else board.issues.push({ sheet: sourceText(u.source), row: u.source.row, field: "number", message: "ერთ ფაილში ერთი ბინის მონაცემები ერთმანეთს ეწინააღმდეგება." });
    }
    let { priceUsd, status, plan } = u;
    if (u.priceOptions.length > 1) {
      const labels = u.priceOptions.map(p => p.label), id = `price:${labels.join("|")}`;
      add({ id, prompt: "ფაილში რამდენიმე ფასია. რომელი ვაჩვენოთ საიტზე?", options: labels.map(label => ({ label, value: label })), field: "priceUsd", identities: [] });
      priceUsd = u.priceOptions.find(p => p.label === answers[id])?.priceUsd ?? priceUsd;
    }
    if (u.blankStatus) {
      const id = "blank-status";
      add({ id, prompt: "ცარიელი სტატუსი რას ნიშნავს?", options: [{ label: "თავისუფალი", value: "available" }, { label: "დაჯავშნილი", value: "reserved" }, { label: "გაყიდული", value: "sold" }], field: "status", identities: [] });
      status = (answers[id] as UnitStatus) || status;
    }
    for (const q of extraction.questions) {
      // priceOptions already owns this exact decision. A second model-worded
      // version must neither ask it twice nor turn its heading into Number().
      if (redundant(q)) continue;
      add(q);
      if (!q.identities.includes(identity) || !answers[q.id]) continue;
      if (q.field === "priceUsd") priceUsd = answers[q.id] === "null" ? null : Number(answers[q.id]);
      if (q.field === "status") status = answers[q.id] as UnitStatus;
      if (q.field === "plan") plan = answers[q.id];
    }
    const unit = { block: u.block, number: u.number, floor: u.floor, areaSqm: u.areaSqm, views: u.views, priceUsd, status, plan };
    const parsed = parseAvailabilitySheet([AVAILABILITY_COLUMNS.map(c => c.header), ...availabilityRows([unit]).slice(1)]);
    if (parsed.problems.length) board.issues.push({ sheet: sourceText(u.source), row: u.source.row, field: "row", message: "არჩეული პასუხით ბინის მონაცემი არასწორია." });
    else { board.units.push(parsed.units[0]); board.sources.push({ sheet: sourceText(u.source), row: u.source.row }); }
  }
  extraction.questions.filter(q=>!redundant(q)
    && !(extraction.units.length===0 && extraction.mappings.length>0 && ["priceUsd","status","plan"].includes(q.field))).forEach(add);
  return { board, questions: questions.filter(q => !q.options.some(o => o.value === answers[q.id])) };
}

export function factLabel(field: string) {
  return ({ name: "სახელი", developer: "დეველოპერი", location: "მდებარეობა", district: "უბანი", handover: "დასრულების ვადა", floors: "სართულები", amenities: "ინფრასტრუქტურა", about: "პროექტის შესახებ", highlight: "მოკლე აღწერა", status: "მშენებლობის სტატუსი" } as Record<string, string>)[field] ?? "მონაცემი";
}
export function factDisplay(value: unknown, field: string): string {
  if (value && typeof value === "object" && sourceLocale in value) return pick(value as ProjectDoc["location"], sourceLocale);
  if (field === "amenities" && Array.isArray(value)) return value.map(v => pick(amenityLabels[v as Amenity], sourceLocale)).join(", ");
  if (field === "status" && typeof value === "string") return pick(statusLabels[value as ProjectStatus], sourceLocale);
  if (field === "handover") {
    if (value === null) return "დასრულებულია";
    const date = value as NonNullable<ProjectDoc["handover"]>;
    return `${date.year} · ${date.quarter} კვარტალი`;
  }
  return String(value ?? "");
}

/** Original apartment and number evidence is immutable through reconciliation. */
export function reconcileExtractions(parts: AiExtraction[], final: AiExtraction): AiExtraction {
  const combined=emptyExtraction();
  for(const part of parts) for(const field of ["units","facts","drawings","mappings","questions","issues"] as const) (combined[field] as unknown[]).push(...part[field]);
  for(const fact of final.facts) if(!combined.facts.some(f=>f.field===fact.field && f.value===fact.value)) combined.facts.push(fact);
  combined.questions.push(...final.questions);combined.issues.push(...final.issues);
  combined.missing=final.missing.length ? [...new Set(final.missing)] : [...new Set(parts.flatMap(p=>p.missing))];
  return combined;
}
