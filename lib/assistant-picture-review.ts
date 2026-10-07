import { parseCutBox, type CutBox, type PictureCut } from "./assistant-cuts";
import { pick } from "./i18n";
import type { ProjectDraft } from "./project-draft";

/** The reviewer can judge pixels and suggest a box, never retarget a drawing.
 * Code owns replacements. These shared labels also make office feedback a
 * normal visible message, with no prompt-writing required. */
export const PICTURE_CRITERIA = "Drawing: include the entire apartment the leader line ends in, its printed number and the whole leader line. For a label beside a plan with a horizontal leader line, follow the line to the apartment and include ALL of that apartment, not just the label-side half. Only drawings receive 4% page padding; neighbours may show on floor plates. Plan picture: one photo of the named type, not a page layout or text. Photo: one image, not a collage or text. Photo and plan-picture cuts use the exact unpadded box. If a photo contains the presentation's navy frame, slivers of neighbouring photos, or a partial type title, return recut with a tighter box around just the single photo.";
export const REVIEW_PICTURES_TOOL = {
  name: "review_picture_cuts", description: `Only for the server's picture-check message. Return exactly one verdict for every listed cut, with a short plain Georgian reason. recut suggests a new unpadded box on the SAME page; never change source, purpose, plan or apartment number. Re-cuts are never checked again. ${PICTURE_CRITERIA}`,
  input_schema: { type: "object", additionalProperties: false, required: ["verdicts"], properties: {
    verdicts: { type: "array", minItems: 1, maxItems: 40, items: { type: "object", additionalProperties: false, required: ["cut_id", "verdict", "reason"], properties: {
      cut_id: { type: "string", pattern: "^[a-f0-9]{64}$" }, verdict: { type: "string", enum: ["ok", "recut", "remove", "doubtful"] }, reason: { type: "string", minLength: 1, maxLength: 300 },
      box: { type: "object", additionalProperties: false, required: ["x", "y", "width", "height"], properties: Object.fromEntries(["x", "y", "width", "height"].map(k => [k, { type: "number", minimum: 0, maximum: 1 }])) },
    } } },
  } },
} as const;
export type PictureVerdict = { cut_id: string; verdict: "ok" | "recut" | "remove" | "doubtful"; reason: string; box?: CutBox };
export function parsePictureVerdicts(value: unknown, cuts: PictureCut[]): PictureVerdict[] {
  const p = value as { verdicts: PictureVerdict[] };
  if (!p || Object.keys(p).join() !== "verdicts" || !Array.isArray(p.verdicts) || p.verdicts.length !== cuts.length || new Set(p.verdicts.map(v => v?.cut_id)).size !== cuts.length) throw new Error("სურათების პასუხი სრულად ვერ დადასტურდა.");
  return p.verdicts.map(v => {
    if (!v || Object.keys(v).some(k => !["cut_id", "verdict", "reason", "box"].includes(k)) || !cuts.some(c => c.id === v.cut_id)
      || !["ok", "recut", "remove", "doubtful"].includes(v.verdict) || typeof v.reason !== "string" || !v.reason.trim() || v.reason.length > 300 || !/[\u10a0-\u10ff]/u.test(v.reason)
      || /—|\b(?:token|tool|cache|Firestore|deploy)\b/iu.test(v.reason) || (v.verdict !== "recut" && v.box !== undefined)) throw new Error("სურათების პასუხი სრულად ვერ დადასტურდა.");
    return { ...v, ...(v.verdict === "recut" ? { box: parseCutBox(v.box) } : {}) };
  });
}
export const PICTURE_STATUS = { ok: "შემოწმებულია", recut: "ხელახლა ამოჭრილი", doubtful: "გადასამოწმებელი", unchecked: "შეუმოწმებელი" };
export function pictureStatus(cut?: PictureCut) {
  if (cut?.recutOf && ["applied", "published"].includes(cut.status)) return "recut";
  return cut?.review?.verdict === "ok" ? "ok" : cut?.review?.verdict === "doubtful" || cut?.review?.verdict === "recut" ? "doubtful" : "unchecked";
}
export const BAD_PICTURE_REASONS = ["ბინა მთლიანად არ ჩანს", "სხვა ბინაა", "ნომერი არ ჩანს", "სხვა"] as const;
export function pictureCaption(cut: PictureCut, draft: ProjectDraft) {
  const name = cut.input.purpose === "plan" ? draft.project.plans.find(p => p.boardPlan === (cut.input as { boardPlan: string }).boardPlan)?.name : undefined;
  return cut.input.purpose === "drawing" ? `${cut.input.block} ${cut.input.number || (cut.input.areaSqm ? `${cut.input.areaSqm} მ²` : "ბინის ნახაზი")}`.trim()
    : cut.input.purpose === "plan" ? (name ? pick(name, "ka") : cut.input.boardPlan) : cut.input.kind;
}
export function pictureFeedback(items: { caption: string; image: string; reason: string }[]) {
  return `გთხოვთ, ხელახლა ამოჭრათ ეს სურათები და შეცვალოთ მითითებული ძველი სურათები. დანიშნულება და ბინის ნომრები შეინარჩუნეთ.\n${items.map((p, i) => `${i + 1}. ${p.caption}: ${p.reason}. შესაცვლელი სურათი: ${p.image}`).join("\n")}`;
}
