import { createProjectDraft, equalValue, draftDiff, draftSummary, draftToPublishable, type ProjectDraft } from "./project-draft";
import { pictureQuestion } from "./assistant-questions";
import { countsOf, STATUS_WORD_KA, type UnitStatus } from "./availability";
import { pick } from "./i18n";
import type { ProjectDoc } from "./projects";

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
export const EXPIRED_READING_REPLY = "ამ საუბრის ფაილების წაკითხვის ვადა გავიდა (24 საათი). შეთავაზება შენარჩუნებულია და შეგიძლიათ გადაამოწმოთ. ახალი წაკითხვისთვის გახსენით ახალი საუბარი და დაამატეთ ფაილები.";
function factsOf(p: ProjectDoc) {
  const fields: { field: string; label: string; value: string }[] = [
    { field: "name", label: "პროექტი", value: p.name }, { field: "developer", label: "დეველოპერი", value: p.developer },
    { field: "location", label: "მდებარეობა", value: pick(p.location, "ka") }, { field: "district", label: "უბანი", value: pick(p.district, "ka") },
    { field: "status", label: "მდგომარეობა", value: p.status === "completed" ? "დასრულებული" : "მშენებარე" },
    { field: "handover", label: "ჩაბარება", value: p.handover ? `${p.handover.year} · ${p.handover.quarter} კვარტალი` : p.status === "completed" ? "დასრულებული" : "დასაზუსტებელია" },
    { field: "floors", label: "სართულები", value: String(p.floors || "") },
  ];
  return fields;
}
export function reviewOf(draft: ProjectDraft) {
  const summary = draftSummary(draft), p = draftToPublishable(draft).project, fields = factsOf(p);
  const missing = draftToPublishable(draft).problems;
  const labels: Record<string, string> = {
    "A valid project slug is required.": "პროექტის ბმულის ბოლო ნაწილი",
    "Project name is required.": "პროექტის სახელი", "Developer is required.": "დეველოპერი", "Location needs Georgian text.": "მდებარეობა ქართულად",
    "District needs Georgian text.": "უბანი ქართულად", "About needs Georgian text.": "პროექტის აღწერა ქართულად", "Highlight needs Georgian text.": "პროექტის პირობები ქართულად",
    "Image alt needs Georgian text.": "მთავარი ფოტოს აღწერა ქართულად", "Floor count is required.": "სართულების რაოდენობა",
    "A main photo with the correct public/VIP access is required.": "მთავარი ფოტო შესაბამისი წვდომით",
    "At least one known amenity is required.": "პროექტის უპირატესობები", "At least one named plan is required (maximum 60).": "გეგმარებების სახელები და სურათები",
    "A complete, validated apartment board is required.": "ბინების სრული სია",
    "Confirm the handover year and quarter, or mark the project completed with no handover.": "ჩაბარების წელი და კვარტალი",
    "Market rate is required without board-derived plans.": "ფასი ან ბინების ფასიანი სია",
  };
  const problems = [...new Set(missing.filter(m => !m.startsWith("Office question:") && !m.startsWith("Broker confirmation required"))
    .map(m => labels[m] ?? (m.startsWith("Forbidden copy:") ? "ტექსტი შესასწორებელია" : "მონაცემები დადასტურებამდე გადასამოწმებელია")))];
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
  const extras: Record<string, string> = { about: "პროექტის აღწერა შეიცვალა", highlight: "პირობები შეიცვალა", imageAlt: "ფოტოს აღწერა შეიცვალა", gallery: "ფოტოები შეიცვალა", layoutImages: "ნახაზები შეიცვალა", plans: "გეგმარებები შეიცვალა", amenities: "უპირატესობები შეიცვალა", mapQuery: "რუკის მდებარეობა შეიცვალა", pricePerSqmUsd: "საწყისი ფასი შეიცვალა" };
  if (draft.base) for (const [field, label] of Object.entries(extras)) if (draftDiff(draft).projectChanges.some(c => c.startsWith(field + ":"))) projectChanges.push(label);
  const blockers = [...new Set([...problems, ...draft.questions.filter(q => q.answer === null && !pictureQuestion(q)).map(q => q.question),
    ...(draft.drawingConfirmations.some(d => !d.confirmed && p.layoutImages.some(image => image.image === d.image && image.block === d.block)) ? ["ნახაზზე ბინების ნომრების დადასტურება"] : [])])];
  return { p, fields, summary, counts: countsOf(draft.units), problems, blockers, projectChanges, apartmentChanges, canConfirm: !missing.length };
}
