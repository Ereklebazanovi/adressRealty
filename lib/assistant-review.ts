import { createProjectDraft, equalValue, draftDiff, draftSummary, draftToPublishable, type ProjectDraft } from "./project-draft";
import { countsOf, STATUS_WORD_KA, type UnitStatus } from "./availability";
import { pick } from "./i18n";
import type { ProjectDoc } from "./projects";
import { projectMapLocation } from "./project-map";

/** Stage 1 results are factual English for the model. Office screens resolve
 * those facts to Georgian instead of leaking storage/parser diagnostics into
 * a broker's review. Units/diffs are derived from the actual saved proposal. */
export const money = (micro: number) => `$${(micro / 1_000_000).toFixed(2)}`;
export function officeError(error: unknown, fallback: string) {
  const text = error instanceof Error ? error.message : "";
  return /[\u10a0-\u10ff]/u.test(text) && !/\b(?:Firestore|Firebase|SDK|tools?|tokens?|draft|cache)\b/iu.test(text) ? text : fallback;
}
export const statusName = (status: string) => STATUS_WORD_KA[status as UnitStatus] ?? status;
export function hasProposal(draft: ProjectDraft) {
  const empty = createProjectDraft({ id: draft.id, ownerUid: draft.ownerUid, slug: draft.slug, now: draft.createdAt, visibility: draft.project.visibility });
  return draft.kind === "edit" || !!draft.units.length || !equalValue(draft.project, empty.project);
}
export const FILE_RETENTION_REPLY = "ფაილების წაკითხვის ასლები მაქსიმუმ 24 საათით ინახება. საუბარი და პროექტის შეთავაზება შენარჩუნებულია.";
export const EXPIRED_READING_REPLY = "ამ საუბრის ძველი ფაილები ასისტენტს აღარ უჩანს (24 საათი გავიდა). რაც მათგან წაიკითხა, შენარჩუნებულია. წერა შეგიძლიათ გააგრძელოთ; თუ ფაილი ისევ საჭიროა, თავიდან დაამატეთ.";
function factsOf(p: ProjectDoc) {
  const fields: { field: string; label: string; value: string }[] = [
    { field: "name", label: "პროექტი", value: p.name }, { field: "developer", label: "დეველოპერი", value: p.developer },
    { field: "location", label: "მდებარეობა", value: pick(p.location, "ka") }, { field: "district", label: "უბანი", value: pick(p.district, "ka") },
    { field: "status", label: "მდგომარეობა", value: p.status === "completed" ? "დასრულებული" : "მშენებარე" },
    { field: "handover", label: "ჩაბარება", value: p.handover ? `${p.handover.year} · ${p.handover.quarter} კვარტალი` : p.status === "completed" ? "დასრულებული" : "დასაზუსტებელია" },
    { field: "floors", label: "სართულები", value: String(p.floors || "") },
    { field: "mapQuery", label: "რუკის მდებარეობა", value: projectMapLocation(p).pinned ? p.mapQuery : "მიახლოებული მდებარეობა (ზუსტი მისამართი არ არის)" },
  ];
  return fields;
}
/** What is missing, and what to write in the chat for it (2026-10-16). A
 * label alone ("developer") left the office guessing where and how to answer;
 * the chat is the one place to answer, so each line says what to type there. */
const MISSING: Record<string, { label: string; hint: string }> = {
  "A valid project slug is required.": { label: "პროექტის ბმული", hint: "ჩატში დაწერეთ პროექტის სახელი, ან ქვემოთ „ბმული და წვდომა“ შეავსეთ." },
  "Project name is required.": { label: "პროექტის სახელი", hint: "ჩატში დაწერეთ: პროექტის სახელია ..." },
  "Developer is required.": { label: "დეველოპერი", hint: "ჩატში დაწერეთ: დეველოპერი არის ..." },
  "Location needs Georgian text.": { label: "მდებარეობა", hint: "ჩატში დაწერეთ: მდებარეობა თბილისი (ან სხვა ქალაქი)." },
  "District needs Georgian text.": { label: "უბანი", hint: "ჩატში დაწერეთ: უბანი ... (ან ქუჩის სახელი)." },
  "About needs Georgian text.": { label: "პროექტის აღწერა", hint: "დაამატეთ დეველოპერის გვერდის ბმული, ან ჩატში ჩაწერეთ აღწერის ტექსტი." },
  "Image alt needs Georgian text.": { label: "მთავარი ფოტოს აღწერა", hint: "ჩატში დაწერეთ: დაწერე მთავარი ფოტოს აღწერა." },
  "Floor count is required.": { label: "სართულების რაოდენობა", hint: "ჩატში დაწერეთ: სართულები ..." },
  "A main photo with the correct public/VIP access is required.": { label: "მთავარი ფოტო", hint: "დაამატეთ შენობის ფოტო ან დეველოპერის გვერდის ბმული." },
  "At least one named plan is required (maximum 60).": { label: "გეგმარებების სახელები", hint: "ჩატში დაწერეთ: გეგმარებებს სახელები დაარქვი." },
  "A complete, validated apartment board is required.": { label: "ბინების სია", hint: "დაამატეთ დეველოპერის Excel, ფასების PDF ან ბინების კატალოგის ბმული. გეგმარებები და საწყისი ფასები სიიდან მომზადდება." },
  "Confirm the handover year and quarter, or mark the project completed with no handover.": { label: "ჩაბარების ვადა", hint: "ჩატში დაწერეთ: ჩაბარება 2028 წლის IV კვარტალი (ან: პროექტი დასრულებულია)." },
  "Market rate is required without board-derived plans.": { label: "ფასი", hint: "დაამატეთ ფასების სია, ან ჩატში დაწერეთ კვადრატული მეტრის ფასი." },
};
function missingFact(problem: string) {
  const phrase = problem.match(/^Forbidden copy: "(.*)".$/)?.[1];
  return MISSING[problem] ?? (phrase !== undefined ? { label: "ტექსტი შესასწორებელია", hint: `ჩატში დაწერეთ: ტექსტში გაასწორე „${phrase}“.` }
    : { label: "მონაცემები გადასამოწმებელია", hint: "ჩატში დაწერეთ: გადაამოწმე შეთავაზება და გაასწორე." });
}
const LANGUAGE_KA: Record<string, string> = { en: "ინგლისური", ru: "რუსული", az: "აზერბაიჯანული", tr: "თურქული" };
/** Languages missing from any text that has Georgian. Not a blocker: the
 * site falls back to Georgian; it tells the office to ask for the rest. */
export function missingLanguages(p: ProjectDoc) {
  const texts = [p.location, p.district, p.about, p.highlight, p.imageAlt, ...p.plans.map(plan => plan.name)].filter(text => text.ka);
  return Object.keys(LANGUAGE_KA).filter(locale => texts.some(text => !text[locale as keyof typeof text])).map(locale => LANGUAGE_KA[locale]);
}
export function reviewOf(draft: ProjectDraft) {
  const summary = draftSummary(draft), p = draftToPublishable(draft).project, fields = factsOf(p);
  const missing = draftToPublishable(draft).problems;
  // A new proposal with no apartments cannot publish, whatever its market rate
  // or plan names: both follow from the board. Listing them beside the board
  // sent the office to answer with a rate that changed nothing (2026-12-19),
  // so until a board exists the board is the one thing asked for.
  const boardless = !draft.units.length && missing.includes("A complete, validated apartment board is required.");
  const shown = boardless ? missing.filter(m => m !== "Market rate is required without board-derived plans." && m !== "At least one named plan is required (maximum 60).") : missing;
  const problems = [...new Set(shown.filter(m => !m.startsWith("Broker confirmation required")).map(m => missingFact(m).label))];
  const before = new Map(draft.base?.units.map(u => [`${u.block}\u0000${u.number}`, u]) ?? []);
  const apartmentChanges = draft.kind === "edit" ? draft.units.flatMap(u => {
    const old = before.get(`${u.block}\u0000${u.number}`), label = `${u.block ? `${u.block} / ` : ""}${u.number}`;
    if (!old) return [`${label}: ბინა დაემატა`];
    const changes = [u.status !== old.status ? `${statusName(old.status)} → ${statusName(u.status)}` : "", u.priceUsd !== old.priceUsd ? `ფასი: ${old.priceUsd ?? "მოთხოვნით"} → ${u.priceUsd ?? "მოთხოვნით"}` : "",
      u.areaSqm !== old.areaSqm ? `ფართობი: ${old.areaSqm} → ${u.areaSqm}` : "", u.floor !== old.floor ? `სართული: ${old.floor} → ${u.floor}` : "", u.plan !== old.plan ? `გეგმარება: ${old.plan} → ${u.plan}` : "",
      JSON.stringify(u.views) !== JSON.stringify(old.views) ? "ხედი შეიცვალა" : ""].filter(Boolean);
    return changes.length ? [`${label}: ${changes.join("; ")}`] : [];
  }) : [];
  const oldFields = draft.base ? factsOf(draft.base.project) : [];
  const projectChanges = draft.base ? fields.filter(f => draftDiff(draft).projectChanges.some(c => c.startsWith(f.field + ":"))).map(f => `${f.label}: ${oldFields.find(old => old.field === f.field)?.value || "არ იყო"} → ${f.value || "არ არის"}`) : [];
  if (draft.base && p.image !== draft.base.project.image) projectChanges.push("მთავარი ფოტო შეიცვალა");
  // Include every other changed field, even when its value is reviewed in a
  // dedicated section below (text, gallery, plans and drawings).
  const extras: Record<string, string> = { about: "პროექტის აღწერა შეიცვალა", highlight: "პირობები შეიცვალა", imageAlt: "ფოტოს აღწერა შეიცვალა", gallery: "ფოტოები შეიცვალა", layoutImages: "ნახაზები შეიცვალა", plans: "გეგმარებები შეიცვალა", amenities: "უპირატესობები შეიცვალა", pricePerSqmUsd: "საწყისი ფასი შეიცვალა" };
  if (draft.base) for (const [field, label] of Object.entries(extras)) if (draftDiff(draft).projectChanges.some(c => c.startsWith(field + ":"))) projectChanges.push(label);
  const unconfirmed = draft.drawingConfirmations.some(d => !d.confirmed && p.layoutImages.some(image => image.image === d.image && image.block === d.block));
  const facts = [...new Map(shown.filter(m => !m.startsWith("Broker confirmation required")).map(m => [missingFact(m).label, missingFact(m)])).values(),
    ...(unconfirmed ? [{ label: "ნახაზზე ბინების ნომრები", hint: "სურათებში დააჭირეთ „ვადასტურებ ნომრებს“." }] : [])];
  const blockers = facts.map(f => f.label);
  return { p, fields, summary, counts: countsOf(draft.units), problems, blockers, missing: facts, languages: missingLanguages(p), projectChanges, apartmentChanges, canConfirm: !missing.length };
}
