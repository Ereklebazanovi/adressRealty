import { availabilityRows, countsOf, parseAvailabilitySheet, sameUnit, type AvailabilityUnit } from "./availability";
import { completeBoard, groupIssues, reviewBoard, validateProposedBoard } from "./availability-import";
import { publicPhotosAreOpen, vipPhotosAreProtected } from "./cloudinary";
import type { GalleryImage, LayoutImage, UnitPlan, Visibility } from "./data";
import { locales, pick, sourceLocale, type Localized } from "./i18n";
import { AREA_TOLERANCE, layoutMatchFor, numbersOf, parseLayoutImages } from "./layout-images";
import { newProjectProblems, projectFromImportedBoard } from "./project-onboarding";
import { plansFromBoard, projectWithBoard } from "./project-board";
import { parseLocalized, parseProjectDoc, PLAN_ID_PATTERN, type ProjectDoc } from "./projects";
import { confirmationProject } from "./assistant-questions";
import { officeTextKey } from "./assistant-copy";
import { isAreaMapQuery } from "./project-map";

/**
 * A proposal is separate from both live documents. The immutable edit base
 * carries Firestore updateTime (not the editable updatedAt field), so a sale
 * or a copy edit by a colleague cannot be overwritten at confirmation time.
 * No dates, random ids, fetches or writes here: replaying tools is deterministic.
 */
export type ProjectSnapshot = {
  project: ProjectDoc; units: AvailabilityUnit[]; fileName: string;
  projectUpdateTime: string; boardUpdateTime: string | null;
};
export type DraftQuestion = { id: string; question: string; answer: string | null };
export type DrawingConfirmation = {
  image: string; block: string; proposedNumbers: string;
  printedLabel: string; confirmed: boolean;
};
export type ProjectDraft = {
  version: 1; id: string; ownerUid: string; kind: "new" | "edit";
  createdAt: string; updatedAt: string; slug: string;
  project: ProjectDoc; units: AvailabilityUnit[]; fileName: string;
  sourceFiles: string[]; questions: DraftQuestion[];
  drawingConfirmations: DrawingConfirmation[]; base: ProjectSnapshot | null;
  /** An explicit zero is price on request, not permission to fill it in. */
  marketRateSet?: boolean;
};
export type DraftResult = {
  ok: boolean; changed: string[]; refused: string[]; problems: string[];
  summary?: ReturnType<typeof draftSummary>;
  projects?: ReturnType<typeof projectSummary>[];
};
export type ToolOutcome = { draft: ProjectDraft; result: DraftResult };

export function createProjectDraft(input: { id: string; ownerUid: string; slug: string; now: string; visibility?: Visibility }): ProjectDraft {
  return {
    version: 1, id: input.id, ownerUid: input.ownerUid, kind: "new",
    createdAt: input.now, updatedAt: input.now, slug: input.slug,
    project: parseProjectDoc(input.slug, { visibility: input.visibility ?? "public" }),
    units: [], fileName: "", sourceFiles: [], questions: [], drawingConfirmations: [], base: null, marketRateSet: false,
  };
}

/** A chat has no project until the office speaks. Its private placeholder
 * cannot be published or used to switch a proposal that already has work. */
export const isProvisionalDraft = (draft: ProjectDraft) => draft.kind === "new" && draft.slug === `conversation-${draft.id}`;
export const validProjectSlug = (slug: string) => typeof slug === "string" && slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

/** Compare maps without depending on Firestore's key ordering. */
export function equalValue(a: unknown, b: unknown): boolean {
  const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)])) : value;
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

/** Copy checks apply to all text entry points, including names and plan names. */
export function copyViolations(value: unknown): string[] {
  const strings = (v: unknown): string[] => typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
  const patterns = [
    /\u2014/g, /(?<![\p{L}\p{N}])ლოტ[\p{L}]*/giu, /(?<![\p{L}\p{N}])лот[\p{L}]*/giu, /\blots?\b/gi,
    /\bboutiques?\b/gi, /(?<![\p{L}\p{N}])ბუტიკ[\p{L}]*/giu, /(?<![\p{L}\p{N}])бутик[\p{L}]*/giu,
    /\bbutik[\p{L}]*/giu, /\bbutiq[\p{L}]*/giu, /\bAddress\s+Realty\b/gi,
  ];
  return [...new Set(strings(value).flatMap(text => patterns.flatMap(pattern => [...text.matchAll(pattern)].map(match => match[0]))))];
}

const fieldProblem: Record<string, string> = {
  slug: "A valid project slug is required.", name: "Project name is required.", developer: "Developer is required.",
  image: "A main photo with the correct public/VIP access is required.", floors: "Floor count is required.",
  pricePerSqmUsd: "Market rate is required without board-derived plans.", plans: "At least one named plan is required (maximum 60).",
  amenities: "At least one known amenity is required.", location: "Location needs Georgian text.",
  district: "District needs Georgian text.", about: "About needs Georgian text.", highlight: "Highlight needs Georgian text.",
  imageAlt: "Image alt needs Georgian text.", board: "A complete, validated apartment board is required.",
  handover: "Confirm the handover year and quarter, or mark the project completed with no handover.",
};

export function draftToPublishable(draft: ProjectDraft) {
  const project = projectWithBoard(confirmationProject(draft), draft.units.length ? { units: draft.units, updatedAt: null } : null);
  const problems = newProjectProblems(project, draft.units, draft.kind === "edit" && draft.base?.boardUpdateTime === null && !draft.units.length, String(project.handover?.year ?? ""))
    .map(problem => fieldProblem[problem.field] ?? `Review ${problem.field}.`);
  if (isProvisionalDraft(draft)) problems.push(fieldProblem.slug);
  // An open question no longer blocks by itself (2026-10-16). The fact it asks
  // about is required or it is not, and validation already gates the required
  // ones. A question that gated on its own was a dead end whenever the model
  // failed to record an answer the office had given: NEXT Oriental stayed
  // blocked on three questions whose facts were already filled in.
  for (const drawing of draft.drawingConfirmations.filter(d => d.proposedNumbers && !d.confirmed && project.layoutImages.some(image => image.image === d.image && image.block === d.block))) problems.push(`Broker confirmation required for drawing numbers ${drawing.proposedNumbers} (${drawing.image}).`);
  for (const drawing of project.layoutImages.filter(d => d.number)) {
    if (!draft.drawingConfirmations.some(f => f.image === drawing.image && f.block === drawing.block && f.proposedNumbers === drawing.number && f.confirmed)) problems.push(`Broker confirmation required for drawing numbers ${drawing.number} (${drawing.image}).`);
  }
  for (const phrase of copyViolations([project.name, project.developer, project.location, project.district, project.about, project.highlight, project.imageAlt, project.plans.map(p => p.name)])) problems.push(`Forbidden copy: "${phrase}".`);
  if (!equalValue(parseProjectDoc(draft.slug, project), project)) problems.push("Project contains values the project parser would drop or change.");
  return { project, units: draft.units, problems: [...new Set(problems)] };
}

export function projectSummary(snapshot: ProjectSnapshot) {
  const project = projectWithBoard(snapshot.project, snapshot.units.length ? { units: snapshot.units, updatedAt: null } : null);
  const prices = snapshot.units.length
    ? snapshot.units.filter(u => u.status === "available" && u.priceUsd !== null).map(u => u.priceUsd!)
    : project.plans.filter(p => !p.soldOut && p.priceFromUsd > 0).map(p => p.priceFromUsd);
  const missing = [
    ...(!snapshot.units.length ? ["No apartment board."] : []),
    ...(!project.motion?.films.length ? ["No film."] : []),
    ...(!project.layoutImages.length ? ["No drawings."] : []),
    ...(!project.handover && project.status !== "completed" ? ["Unknown handover."] : []),
    ...newProjectProblems(project, snapshot.units, !snapshot.units.length, String(project.handover?.year ?? "")).map(p => fieldProblem[p.field] ?? `Review ${p.field}.`),
  ];
  return {
    slug: project.slug, name: project.name, visibility: project.visibility, status: project.status, pricesHidden: project.pricesHidden,
    facts: { name: project.name, developer: project.developer, location: project.location, district: project.district,
      status: project.status, handover: project.handover, floors: project.floors, amenities: project.amenities,
      mapQuery: project.mapQuery, pricePerSqmUsd: project.pricePerSqmUsd, parking: project.parking },
    counts: countsOf(snapshot.units),
    blocks: [...new Set(snapshot.units.map(u => u.block))].map(block => ({ block, ...countsOf(snapshot.units.filter(u => u.block === block)) })),
    fromPriceUsd: prices.length ? Math.min(...prices) : null,
    plans: project.plans, photos: { main: project.image, gallery: project.gallery }, drawings: project.layoutImages,
    planCounts: project.plans.filter(p => p.boardPlan).map(p => ({ boardPlan: p.boardPlan!, ...countsOf(snapshot.units.filter(u => u.plan.trim().toLowerCase() === p.boardPlan!.trim().toLowerCase())) })),
    texts: { about: project.about, highlight: project.highlight, imageAlt: project.imageAlt },
    missing: [...new Set(missing)],
  };
}

export type ApartmentQuery = { rows?: boolean; block?: string; status?: AvailabilityUnit["status"]; plan?: string; number?: string; offset?: number; limit?: number };
export function draftSummary(draft: ProjectDraft, query: ApartmentQuery = {}) {
  const rows = draft.units.filter(u => (query.block === undefined || u.block === query.block)
    && (query.status === undefined || u.status === query.status) && (query.plan === undefined || u.plan === query.plan)
    && (query.number === undefined || u.number === query.number));
  const offset = Math.max(0, query.offset ?? 0), limit = Math.min(50, Math.max(1, query.limit ?? 50));
  return { ...projectSummary({ project: draft.project, units: draft.units, fileName: draft.fileName, projectUpdateTime: "", boardUpdateTime: null }),
    kind: draft.kind, ...(query.rows ? { units: rows.slice(offset, offset + limit), rows: { total: rows.length, offset, limit, nextOffset: offset + limit < rows.length ? offset + limit : null } } : {}),
    fileName: draft.fileName, sourceFiles: draft.sourceFiles, questions: draft.questions,
    drawingConfirmations: draft.drawingConfirmations, problems: draftToPublishable(draft).problems };
}

export function toolResult(draft: ProjectDraft, changed: string[] = [], refused: string[] = []): ToolOutcome {
  return { draft, result: { ok: !refused.length, changed, refused, problems: draftToPublishable(draft).problems } };
}

export function listProjects(draft: ProjectDraft, input: { projects: ProjectSnapshot[] }): ToolOutcome {
  return { draft, result: { ...toolResult(draft).result, projects: input.projects.map(projectSummary) } };
}
export function getProject(draft: ProjectDraft, input: ProjectSnapshot, query: ApartmentQuery = {}): ToolOutcome {
  const empty = createProjectDraft({ id: draft.id, ownerUid: draft.ownerUid, slug: input.project.slug, now: draft.createdAt });
  const view = startEdit(empty, input);
  if (!view.result.ok) return toolResult(draft, [], view.result.refused);
  return { draft, result: { ...toolResult(draft).result, summary: draftSummary(view.draft, query) } };
}
export function startEdit(draft: ProjectDraft, input: ProjectSnapshot): ToolOutcome {
  if (input.project.slug !== draft.slug && !isProvisionalDraft(draft)) return toolResult(draft, [], ["Cannot change another project: create a separate conversation."]);
  if (draft.kind === "edit" || !equalValue(draft.project, createProjectDraft({ id: draft.id, ownerUid: draft.ownerUid, slug: draft.slug, now: draft.createdAt, visibility: draft.project.visibility }).project) || draft.units.length || (!isProvisionalDraft(draft) && draft.questions.length) || draft.sourceFiles.length) {
    return toolResult(draft, [], ["start_edit requires an empty draft; existing work is never overwritten."]);
  }
  if (!input.projectUpdateTime || (input.units.length > 0 && (!input.boardUpdateTime || !validateProposedBoard(input.units)))) return toolResult(draft, [], ["Published snapshot is missing versions or has an invalid board."]);
  const project = structuredClone(input.project);
  // A pictures-only edit need not call set_units. Give an unset rate the
  // same suggestion here, visibly in the edit diff, while the base stays exact.
  if (!project.pricePerSqmUsd && input.units.length) project.pricePerSqmUsd = projectFromImportedBoard(project, input.units).pricePerSqmUsd;
  const next: ProjectDraft = { ...draft, kind: "edit", slug: input.project.slug, marketRateSet: input.project.pricePerSqmUsd > 0, project, units: structuredClone(input.units), fileName: input.fileName,
    base: structuredClone(input), drawingConfirmations: input.project.layoutImages.filter(d => d.number).map(d => ({ image: d.image, block: d.block, proposedNumbers: d.number, printedLabel: PUBLISHED_DRAWING_LABEL, confirmed: true })) };
  return toolResult(next, [`Opened edit proposal for ${next.slug}; published content is unchanged.`]);
}
export function getDraft(draft: ProjectDraft, query: ApartmentQuery = {}): ToolOutcome {
  return { draft, result: { ...toolResult(draft).result, summary: draftSummary(draft, query) } };
}

export type ProjectFacts = Partial<Pick<ProjectDoc, "slug" | "name" | "developer" | "location" | "district" | "status" | "handover" | "floors" | "amenities" | "mapQuery" | "pricePerSqmUsd" | "parking">>;
function parsedChange(draft: ProjectDraft, input: Partial<ProjectDoc>): ToolOutcome {
  const phrases = copyViolations(input);
  if (phrases.length) return toolResult(draft, [], phrases.map(p => `Forbidden copy: "${p}".`));
  const candidate = { ...draft.project, ...input };
  const parsed = parseProjectDoc(draft.slug, candidate);
  const dropped = Object.keys(input).filter(key => !equalValue(parsed[key as keyof ProjectDoc], candidate[key as keyof ProjectDoc]));
  if (dropped.length) return toolResult(draft, [], dropped.map(key => `Invalid ${key}: the project parser would drop or change it.`));
  if (!(draft.project.visibility === "vip" ? vipPhotosAreProtected(parsed) : publicPhotosAreOpen(parsed))) return toolResult(draft, [], ["Photo access must match public/VIP visibility."]);
  return toolResult({ ...draft, project: parsed }, Object.keys(input).filter(k => !equalValue(draft.project[k as keyof ProjectDoc], parsed[k as keyof ProjectDoc])).map(k => `Changed ${k}.`));
}
/** Free office removal also serves a checked remove verdict. Reuse the same
 * parser and access gate as every stage 1 picture mutation; do not touch live
 * content or discard the cut's cleanup receipt. */
/** The marker start_edit gives drawings already confirmed on the live site.
 * It is stored in drafts, so the value must not change; it is not a printed
 * label and the office never sees it as one. */
export const PUBLISHED_DRAWING_LABEL = "Previously broker-published drawing";
export function removeDraftPicture(draft: ProjectDraft, image: string): ToolOutcome {
  const p = draft.project;
  if (typeof image !== "string" || !image || ![p.image, ...p.gallery.map(x => x.src), ...p.plans.map(x => x.planImage), ...p.layoutImages.map(x => x.image)].includes(image)) return toolResult(draft, [], ["Picture no longer belongs to this proposal."]);
  const outcome = parsedChange(draft, { image: p.image === image ? "" : p.image, gallery: p.gallery.filter(x => x.src !== image), plans: p.plans.map(x => x.planImage === image ? { ...x, planImage: "" } : x), layoutImages: p.layoutImages.filter(x => x.image !== image) });
  if (outcome.result.ok) outcome.draft.drawingConfirmations = outcome.draft.drawingConfirmations.filter(x => x.image !== image);
  return outcome;
}
export function setProjectFacts(draft: ProjectDraft, input: ProjectFacts): ToolOutcome {
  const allowed = ["slug", "name", "developer", "location", "district", "status", "handover", "floors", "amenities", "mapQuery", "pricePerSqmUsd", "parking"];
  if (Object.keys(input).some(k => !allowed.includes(k))) return toolResult(draft, [], ["Unsupported project fact; visibility is an office action."]);
  if (input.slug !== undefined && (!validProjectSlug(input.slug) || (draft.kind !== "new" && input.slug !== draft.slug))) return toolResult(draft, [], ["Only a new project's valid slug can change."]);
  const { slug = draft.slug, ...facts } = input;
  const outcome = parsedChange({ ...draft, slug, project: { ...draft.project, slug } }, facts);
  // A filled district used to suppress the public approximation caption.
  // Refuse that explicit proposal atomically, while leaving existing edits
  // alone when the model is changing unrelated facts.
  if (outcome.result.ok && input.mapQuery?.trim() && isAreaMapQuery(input.mapQuery, outcome.draft.project))
    return toolResult(draft, [], ["mapQuery contains only the district/city/country. Use the building's source-backed street address, coordinates or Plus Code; otherwise leave mapQuery empty and report that the map is approximate. Do not guess or ask about an optional map pin."]);
  return outcome.result.ok ? toolResult({ ...outcome.draft, ...(input.pricePerSqmUsd !== undefined ? { marketRateSet: true } : {}) }, [...(slug !== draft.slug ? ["Changed slug."] : []), ...outcome.result.changed]) : toolResult(draft, [], outcome.result.refused);
}

/** A visibility switch first swaps each picture for the server's copy in the
 * new access (2026-10-19: the toggle used to refuse, and only a re-upload of
 * every picture got past it). Drawing confirmations follow their pictures. */
export function withPictureCopies(draft: ProjectDraft, photos: Record<string, string>): ProjectDraft {
  const swap = (url: string) => photos[url] && cloudinaryImage(photos[url]) ? photos[url] : url, p = draft.project;
  return { ...draft, drawingConfirmations: draft.drawingConfirmations.map(f => ({ ...f, image: swap(f.image) })),
    project: { ...p, image: swap(p.image), gallery: p.gallery.map(g => ({ ...g, src: swap(g.src) })), plans: p.plans.map(plan => ({ ...plan, planImage: swap(plan.planImage) })), layoutImages: p.layoutImages.map(d => ({ ...d, image: swap(d.image) })) } };
}
/** Access is an office decision, outside the model schema. Recheck every
 * referenced image so a public upload never becomes a VIP photo by a toggle. */
export function setDraftVisibility(draft: ProjectDraft, visibility: "public" | "vip"): ToolOutcome {
  if (draft.kind !== "new" || !["public", "vip"].includes(visibility)) return toolResult(draft, [], ["Only a new project's visibility can change."]);
  const project = { ...draft.project, visibility };
  if (!(visibility === "vip" ? vipPhotosAreProtected(project) : publicPhotosAreOpen(project))) return toolResult(draft, [], ["Photo access must match public/VIP visibility."]);
  return toolResult({ ...draft, project }, ["Changed visibility."]);
}
export function setTexts(draft: ProjectDraft, input: Partial<Record<"about" | "highlight" | "imageAlt", Partial<Localized>>>): ToolOutcome {
  if (Object.keys(input).some(k => !["about", "highlight", "imageAlt"].includes(k))) return toolResult(draft, [], ["Unsupported text field."]);
  const patch: Partial<ProjectDoc> = {};
  for (const [field, value] of Object.entries(input)) {
    if (!value || !pick(parseLocalized({ ka: value.ka }), sourceLocale)) return toolResult(draft, [], [`${field}: Georgian (ka) is required.`]);
    const parsed = parseLocalized(value);
    if (Object.entries(value).some(([k, v]) => !locales.includes(k as typeof locales[number]) || parsed[k as typeof locales[number]] !== v)) return toolResult(draft, [], [`${field}: invalid locale or text that the parser would change.`]);
    patch[field as "about" | "highlight" | "imageAlt"] = parsed;
  }
  return parsedChange(draft, patch);
}

const identity = (u: Pick<AvailabilityUnit, "block" | "number">) => `${u.block.trim().toLowerCase()}\0${u.number.trim().toLowerCase()}`;
/** Existing validation remains authoritative; diagnostics only explain its refusal. */
export function boardIssues(units: AvailabilityUnit[]) {
  let issues;
  try {
    const parsed = parseAvailabilitySheet(availabilityRows(units));
    issues = parsed.problems.map(p => ({ sheet: "", row: p.row - 1, field: p.column ?? "board", message: `Invalid apartment ${p.code}.` }));
    if (!issues.length) issues = units.flatMap((u, i) => !parsed.units[i] || !sameUnit(u, parsed.units[i]) ? [{ sheet: "", row: i + 1, field: "board", message: "Apartment values would be normalized; supply canonical values." }] : []);
  } catch {
    issues = units.flatMap((unit, i) => validateProposedBoard([unit]) ? [] : [{ sheet: "", row: i + 1, field: "board", message: "Malformed apartment row." }]);
    if (!issues.length) issues = [{ sheet: "", row: 0, field: "board", message: "Malformed apartment rows." }];
  }
  return groupIssues(issues).map(g => `${g.message} Count: ${g.issues.length}; example rows: ${g.issues.slice(0, 3).map(i => i.row).join(", ")}.`);
}
export function setUnits(draft: ProjectDraft, input: { mode: "replace" | "merge"; units: AvailabilityUnit[]; missing?: "keep" | "sold"; sourceFiles?: string[]; fileName?: string }): ToolOutcome {
  if (!validateProposedBoard(input.units)) return toolResult(draft, [], boardIssues(input.units));
  if (copyViolations(input.units.map(u => u.plan)).length) return toolResult(draft, [], copyViolations(input.units.map(u => u.plan)).map(p => `Forbidden copy: "${p}".`));
  const absent = reviewBoard(draft.units, input.units).missing;
  if (input.mode === "replace" && absent.length && !input.missing) return toolResult(draft, [], [`Replace omits ${absent.length} apartments (${absent.slice(0, 3).map(u => `${u.block} ${u.number}`.trim()).join(", ")}); choose missing: keep or sold.`]);
  if (!["merge", "replace"].includes(input.mode) || (input.missing !== undefined && !["keep", "sold"].includes(input.missing))) return toolResult(draft, [], ["Invalid merge or missing-apartment policy."]);
  const units = input.mode === "merge"
    ? [...draft.units.map(u => input.units.find(v => identity(u) === identity(v)) ?? u), ...input.units.filter(u => !draft.units.some(v => identity(u) === identity(v)))]
    : completeBoard(draft.units, input.units, input.missing ?? "keep");
  if (!validateProposedBoard(units)) return toolResult(draft, [], boardIssues(units));
  if (new Set(units.map(u => u.plan.trim().toLowerCase())).size > 60) return toolResult(draft, [], ["More than 60 board plan groups."]);
  // Match the guide's initial suggestion without changing its floor count
  // guess or overriding an office rate (including explicitly requested zero).
  const project = !draft.marketRateSet && (draft.marketRateSet === false || !draft.project.pricePerSqmUsd)
    ? { ...draft.project, pricePerSqmUsd: projectFromImportedBoard(draft.project, units).pricePerSqmUsd } : draft.project;
  return toolResult({ ...draft, project, units, fileName: input.fileName ?? draft.fileName, sourceFiles: [...new Set([...draft.sourceFiles, ...(input.sourceFiles ?? [])])] },
    [`${input.mode === "merge" ? "Merged" : "Reviewed replacement of"} ${input.units.length} apartments.`, ...(input.mode === "replace" && absent.length ? [`${absent.length} omitted apartments ${input.missing === "sold" ? "marked sold" : "kept"}; none deleted.`] : [])]);
}

export function setPlanNames(draft: ProjectDraft, input: { plans: { boardPlan: string; name: Localized; planImage: string; badges?: UnitPlan["badges"]; id?: string }[] }): ToolOutcome {
  const plans = plansFromBoard(draft.project.plans, draft.units);
  const patch = new Map<string, UnitPlan>();
  for (const entry of input.plans) {
    const plan = plans.find(p => p.boardPlan === entry.boardPlan && draft.units.some(u => u.plan === entry.boardPlan));
    if (!plan || patch.has(plan.id)) return toolResult(draft, [], [`Plan not on the board, or repeated: ${entry.boardPlan}.`]);
    if (!locales.every(locale => typeof entry.name[locale] === "string" && entry.name[locale].trim())) return toolResult(draft, [], [`Plan ${entry.boardPlan} needs all five display names.`]);
    if (entry.planImage && !cloudinaryImage(entry.planImage)) return toolResult(draft, [], ["Plan picture must be an already-uploaded Cloudinary image URL."]);
    if (entry.id !== undefined && (!PLAN_ID_PATTERN.test(entry.id) || (entry.id !== plan.id && (draft.kind === "edit" || draft.project.plans.some(p => p.boardPlan === entry.boardPlan))))) return toolResult(draft, [], ["A published or previously assigned plan id cannot change; only a new group's initial id may be supplied."]);
    patch.set(plan.id, { ...plan, id: entry.id ?? plan.id, name: entry.name, planImage: entry.planImage, badges: entry.badges ?? plan.badges });
  }
  // Initial groups arrive in presentation order. Once assigned, changing a
  // single display name must not reorder the other groups or reassign ids.
  const ordered = draft.project.plans.length ? plans.map(p => patch.get(p.id) ?? p)
    : [...input.plans.map(entry => patch.get(plans.find(p => p.boardPlan === entry.boardPlan)!.id)!), ...plans.filter(p => !patch.has(p.id))];
  if (new Set(ordered.map(p => p.id)).size !== ordered.length) return toolResult(draft, [], ["Plan ids must be unique."]);
  return parsedChange(draft, { plans: ordered });
}
export function cloudinaryImage(value: string): boolean {
  try {
    const url = new URL(value);
    // Stored originals only. Delivery transformations belong to the public
    // image component or protected signer, never to model-supplied URLs.
    return value.length <= 600 && url.protocol === "https:" && url.hostname === "res.cloudinary.com" && !url.username && !url.password && !url.search && !url.hash
      && /^\/[A-Za-z0-9_-]+\/image\/(upload|authenticated)\/v[0-9]+\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.[A-Za-z0-9]{2,5}$/.test(url.pathname);
  } catch { return false; }
}
export function addPhotos(draft: ProjectDraft, input: { photos: GalleryImage[]; main?: string }): ToolOutcome {
  if (input.photos.some(p => !cloudinaryImage(p.src)) || (input.main && !cloudinaryImage(input.main))) return toolResult(draft, [], ["Photos must be already-uploaded Cloudinary image URLs."]);
  const gallery = [...draft.project.gallery];
  for (const photo of input.photos) if (!gallery.some(p => p.src === photo.src)) gallery.push(photo);
  const main = input.main ?? draft.project.image;
  return parsedChange(draft, { gallery: gallery.filter(photo => photo.src !== main), ...(input.main ? { image: input.main } : {}) });
}
export function addLayoutImages(draft: ProjectDraft, input: { drawings: (LayoutImage & { printed_label?: string; confirmed?: never })[] }): ToolOutcome {
  const drawings = [...draft.project.layoutImages], flags = [...draft.drawingConfirmations];
  for (const entry of input.drawings) {
    if ("confirmed" in entry) return toolResult(draft, [], ["A tool cannot confirm drawing numbers; only a broker can."]);
    if (!cloudinaryImage(entry.image)) return toolResult(draft, [], ["Drawing must be an already-uploaded Cloudinary image URL."]);
    if (entry.number && !entry.printed_label?.trim()) return toolResult(draft, [], [`Drawing numbers ${entry.number} require printed_label evidence.`]);
    if (entry.number && !numbersOf(entry.number).every(n => numbersOf(entry.printed_label ?? "").includes(n))) return toolResult(draft, [], ["Printed label must include every proposed apartment number."]);
    const row: LayoutImage = { image: entry.image, areaSqm: entry.areaSqm, block: entry.block, number: "" };
    if (!entry.number && entry.areaSqm === null) return toolResult(draft, [], ["A drawing needs an area or evidenced apartment numbers."]);
    if (!equalValue(parseLayoutImages([row]), [row])) return toolResult(draft, [], ["Invalid drawing: the drawing parser would drop or change it."]);
    if (drawings.some(d => d.image === entry.image && d.block === entry.block)) return toolResult(draft, [], ["Drawing already exists; its confirmed numbers cannot be overwritten by a tool."]);
    drawings.push(row);
    if (entry.number) flags.push({ image: entry.image, block: entry.block, proposedNumbers: entry.number, printedLabel: entry.printed_label!, confirmed: false });
  }
  const outcome = parsedChange(draft, { layoutImages: drawings });
  return outcome.result.ok ? toolResult({ ...outcome.draft, drawingConfirmations: flags }, [`Added ${input.drawings.length} drawings; proposed numbers remain unconfirmed.`]) : outcome;
}
/** Marks drawings a developer catalogue assigned to apartments. Like the
 * published marker it is stored, so the value must not change. */
export const CATALOGUE_DRAWING_LABEL = "Developer catalogue mapping";
export type CatalogueApartment = { number: string; house: string; section: string; areaSqm: number; drawing: string };
/**
 * A developer catalogue's own apartment-to-drawing assignment counts as the
 * apartment's plan (the user, 2026-10-16). Flatshow assigns each drawing to its
 * apartments; Claude's by-hand use of it for Cinema City and NEXT Oriental was
 * correct every time (room areas summed to the apartment area). This is not a
 * model call: the server re-reads the catalogue and links by number, refusing
 * a match that is ambiguous across buildings or differs in area by over 1 m².
 * A drawing already on an apartment, confirmed by the office, is kept.
 */
export function linkCatalogueDrawings(draft: ProjectDraft, input: { apartments: CatalogueApartment[]; drawings: { drawing: string; image: string }[] }): ToolOutcome & { linked: number } {
  const images = new Map(input.drawings.filter(d => cloudinaryImage(d.image)).map(d => [d.drawing, d.image]));
  const key = (value: string) => value.trim().toLowerCase();
  // Use the public board's matching rule: an existing number-labelled drawing
  // without a block (or covering a block prefix) is already this apartment's
  // own plan. A catalogue refresh must not silently override that office choice.
  const own = (unit: AvailabilityUnit) => layoutMatchFor(unit, draft.project.layoutImages)?.exact === true;
  const groups = new Map<string, { image: string; block: string; numbers: string[]; areas: number[] }>();
  for (const unit of draft.units) {
    if (own(unit)) continue;
    let rows = input.apartments.filter(a => key(a.number) === key(unit.number) && images.has(a.drawing));
    if (rows.length > 1) rows = rows.filter(a => [a.house, a.section, a.house + a.section, `${a.house}-${a.section}`].some(v => v && key(v) === key(unit.block)));
    if (rows.length !== 1 || Math.abs(rows[0].areaSqm - unit.areaSqm) > AREA_TOLERANCE) continue;
    const image = images.get(rows[0].drawing)!, group = groups.get(`${image}\0${unit.block}`) ?? { image, block: unit.block, numbers: [], areas: [] };
    group.numbers.push(unit.number.trim()); group.areas.push(unit.areaSqm); groups.set(`${image}\0${unit.block}`, group);
  }
  const drawings = [...draft.project.layoutImages], flags = [...draft.drawingConfirmations];
  let linked = 0;
  for (const group of groups.values()) {
    // One drawing usually serves a whole riser of floors. Keep each stored
    // number list within the drawing parser's 200 characters.
    const lists: string[][] = [[]];
    for (const number of group.numbers) { if ([...lists.at(-1)!, number].join(", ").length > 200) lists.push([]); lists.at(-1)!.push(number); }
    const areaSqm = new Set(group.areas).size === 1 ? group.areas[0] : null;
    for (const numbers of lists) {
      const number = numbers.join(", ");
      if (drawings.some(d => d.image === group.image && d.block === group.block && d.number === number)) continue;
      drawings.push({ image: group.image, areaSqm, block: group.block, number });
      flags.push({ image: group.image, block: group.block, proposedNumbers: number, printedLabel: CATALOGUE_DRAWING_LABEL, confirmed: true });
      linked += numbers.length;
    }
  }
  if (!linked) return { ...toolResult(draft), linked: 0 };
  const outcome = parsedChange(draft, { layoutImages: drawings });
  return outcome.result.ok ? { ...toolResult({ ...outcome.draft, drawingConfirmations: flags }, [`Linked catalogue drawings to ${linked} apartments.`]), linked } : { ...outcome, linked: 0 };
}
export function askOffice(draft: ProjectDraft, input: { id: string; question: string }): ToolOutcome {
  const repeated = draft.questions.find(q => officeTextKey(q.question) === officeTextKey(input.question));
  if (repeated) return toolResult(draft, [], [ `Question already recorded as ${repeated.id}; preserve its answer.` ]);
  if (draft.questions.some(q => q.id === input.id)) return toolResult(draft, [], ["Question id already exists; the previous answer is preserved."]);
  return toolResult({ ...draft, questions: [...draft.questions, { ...input, answer: null }] }, [`Recorded office question ${input.id}: ${input.question}`]);
}
export function resolveQuestion(draft: ProjectDraft, input: { id: string; answer: string }): ToolOutcome {
  if (!input.answer.trim() || !draft.questions.some(q => q.id === input.id)) return toolResult(draft, [], ["A known question and a non-empty office answer are required."]);
  return toolResult({ ...draft, questions: draft.questions.map(q => q.id === input.id ? { ...q, answer: input.answer } : q) }, [`Recorded answer to ${input.id}. Recording changes no fact: apply what the answer gives with the matching tool in this same turn.`]);
}

/** Derived plan minima are consequences of a sale, not additional broker edits. */
export function draftDiff(draft: ProjectDraft) {
  const problems = draftToPublishable(draft).problems;
  if (!draft.base || draft.kind !== "edit") return { projectChanges: [], apartmentChanges: [], problems: [...problems, "An edit base is required."] };
  const describe = (field: string, v: unknown) => field === "handover" && v ? `${(v as { year: number }).year} Q${(v as { quarter: number }).quarter}` : typeof v === "string" ? v || "empty" : JSON.stringify(v);
  const effective = confirmationProject(draft);
  const projectChanges = Object.keys(effective).filter(k => !equalValue(effective[k as keyof ProjectDoc], draft.base!.project[k as keyof ProjectDoc]))
    .map(k => `${k === "image" ? "Main photo" : k}: ${describe(k, draft.base!.project[k as keyof ProjectDoc])} -> ${describe(k, effective[k as keyof ProjectDoc])}`);
  const before = new Map(draft.base.units.map(u => [identity(u), u]));
  const after = new Map(draft.units.map(u => [identity(u), u]));
  const apartmentChanges = draft.units.flatMap(u => {
    const old = before.get(identity(u));
    const label = `${u.block ? `${u.block} / ` : ""}${u.number}`;
    if (!old) return [`${label}: apartment added`];
    return (Object.keys(u) as (keyof AvailabilityUnit)[]).filter(k => !equalValue(u[k], old[k])).map(k => `${label}: ${k === "status" ? "" : `${k}: `}${describe(k, old[k])} -> ${describe(k, u[k])}`);
  });
  if (draft.base.units.some(u => !after.has(identity(u)))) problems.push("Existing apartments cannot be deleted; keep them or mark them sold.");
  return { projectChanges, apartmentChanges, problems };
}
