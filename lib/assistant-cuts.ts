import { ALL_IMAGE_KINDS } from "./projects";
import { addLayoutImages, addPhotos, setPlanNames, type ProjectDraft } from "./project-draft";
import { numbersOf } from "./layout-images";

/** Displayed-page fractions survive PDF rotation and different render scales.
 * Drawing padding protects labels/leader lines. Photos use the exact box:
 * padding pulled Cinema City's page frame and neighbouring photos into cuts. */
export type CutBox = { x: number; y: number; width: number; height: number };
export type CutInput = { source_id: string; box: CutBox; replace_image?: string } & (
  | { purpose: "photo"; kind: typeof ALL_IMAGE_KINDS[number]; main: boolean }
  | { purpose: "plan"; boardPlan: string }
  | { purpose: "drawing"; areaSqm: number | null; block: string; number: string; printed_label?: string }
);
export type PictureCut = {
  id: string; toolId: string; sourceId: string; sourcePartId: string; name: string; page: number;
  input: CutInput; publicId: string; deliveryType: "upload" | "authenticated";
  uploadRequested: boolean; url: string; status: "pending" | "applied" | "skipped" | "deleted" | "published";
  result?: string;
  ticketAt?: number;
  turnKey?: string;
  recutOf?: string;
  review?: { verdict: "ok" | "recut" | "remove" | "doubtful"; reason: string };
};
export type PictureCheck = { turnKey: string; status: "running" | "done" | "failed"; manual: boolean; startedAt: number; reason: string; cutIds: string[]; historyBaseHash: string; summary?: string };
export type CutState = { conversationId: string; slug: string; total: number; turnKey: string; turnCount: number; draftHash: string; cuts: PictureCut[]; checks?: PictureCheck[] };
export const CUTS_PER_TURN = 40, CUTS_PER_CONVERSATION = 200;
export const CUT_PADDING = 0.04;
const str = (value: unknown, max: number, required = false) => typeof value === "string" && value.length <= max && (!required || !!value.trim());
export function parseCutBox(value: unknown): CutBox {
  const b = value as CutBox;
  if (!b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).sort().join() !== "height,width,x,y"
    || [b.x, b.y, b.width, b.height].some(v => typeof v !== "number" || !Number.isFinite(v))
    || b.x < 0 || b.y < 0 || b.x >= 1 || b.y >= 1 || b.width <= 0 || b.height <= 0 || b.x + b.width > 1.000000001 || b.y + b.height > 1.000000001) throw new Error("სურათის მონაკვეთი არასწორია.");
  return { ...b };
}
export function paddedCutBox(value: CutBox, purpose: CutInput["purpose"]): CutBox {
  const b = parseCutBox(value);
  if (purpose !== "drawing") return b;
  const x = Math.max(0, b.x - CUT_PADDING), y = Math.max(0, b.y - CUT_PADDING);
  return { x, y, width: Math.min(1, b.x + b.width + CUT_PADDING) - x, height: Math.min(1, b.y + b.height + CUT_PADDING) - y };
}
export function cutGeometry(pageWidth: number, pageHeight: number, box: CutBox, purpose: CutInput["purpose"]) {
  if (![pageWidth, pageHeight].every(v => Number.isFinite(v) && v > 0)) throw new Error("PDF გვერდის ზომა არასწორია.");
  const b = paddedCutBox(box, purpose), w = pageWidth * b.width, h = pageHeight * b.height;
  // Render the region directly, not a 300-dpi full-page canvas. The same
  // bound works for large architectural sheets and portrait/rotated pages.
  const scale = Math.min(300 / 72, 4094 / Math.max(w, h), Math.sqrt(11_990_000 / (w * h)));
  const left = Math.floor(b.x * pageWidth * scale), top = Math.floor(b.y * pageHeight * scale);
  return { box: b, scale, left, top, width: Math.ceil((b.x + b.width) * pageWidth * scale) - left, height: Math.ceil((b.y + b.height) * pageHeight * scale) - top };
}
export function parseCutInput(value: unknown): CutInput {
  const p = value as CutInput;
  const common = ["source_id", "box", "purpose", "replace_image"];
  const fields = p?.purpose === "photo" ? ["kind", "main"] : p?.purpose === "plan" ? ["boardPlan"] : p?.purpose === "drawing" ? ["areaSqm", "block", "number", "printed_label"] : [];
  if (!p || !fields.length || Object.keys(p).some(k => ![...common, ...fields].includes(k)) || !/^[a-f0-9]{64}$/.test(p.source_id)
    || (p.replace_image !== undefined && !str(p.replace_image, 600, true))) throw new Error("სურათის მოთხოვნა არასწორია.");
  parseCutBox(p.box);
  if (p.purpose === "photo" && (!(ALL_IMAGE_KINDS as readonly unknown[]).includes(p.kind) || typeof p.main !== "boolean")
    || p.purpose === "plan" && !str(p.boardPlan, 60, true)
    || p.purpose === "drawing" && (!(p.areaSqm === null || typeof p.areaSqm === "number" && Number.isFinite(p.areaSqm) && p.areaSqm > 0 && p.areaSqm <= 10000)
      || !str(p.block, 20) || !str(p.number, 200) || (p.printed_label !== undefined && !str(p.printed_label, 600, true))
      || (!!p.number && (!p.printed_label || numbersOf(p.number).some(n => !numbersOf(p.printed_label!).includes(n)))))) throw new Error("სურათის აღწერა ან დაბეჭდილი ნომერი გადასამოწმებელია.");
  return structuredClone(p);
}
export const CUT_PAGE_TOOL = {
  name: "cut_page_picture", description: "Choose a picture from a visual PDF page already supplied in this conversation. source_id is its exact page source ID; box is top-left fractions of the rotated displayed page. The browser pads drawings only by 4% of the page on each side. Photo and plan-picture boxes are rendered exactly without padding. Up to 40 cuts per office turn, 200 per conversation. No inference continuation follows cuts. Use photo, plan (existing boardPlan) or drawing. Required by purpose: photo needs kind and main; plan needs boardPlan; drawing needs areaSqm (or null), block (may be empty) and number (may be empty). Drawings must include the WHOLE apartment the leader line ends in, the visible printed number AND the entire leader line. When the label sits beside a plan on a horizontal leader line, include the whole apartment, not just its label-side half. Plan pictures must be one type photo, not a page layout or text. Photos must be one image, not a collage or text; numbered drawings still require office confirmation. A better cut requires a new office request and a new call; replace_image names the prior proposal image to replace. Never retry automatically.",
  input_schema: {
    type: "object", additionalProperties: false, required: ["source_id", "box", "purpose"],
    properties: {
      source_id: { type: "string", pattern: "^[a-f0-9]{64}$" },
      box: { type: "object", additionalProperties: false, required: ["x", "y", "width", "height"], properties: Object.fromEntries(["x", "y", "width", "height"].map(k => [k, { type: "number", minimum: 0, maximum: 1 }])) },
      purpose: { type: "string", enum: ["photo", "plan", "drawing"] }, replace_image: { type: "string", maxLength: 600 },
      kind: { type: "string", enum: ALL_IMAGE_KINDS }, main: { type: "boolean" }, boardPlan: { type: "string", maxLength: 60 },
      areaSqm: { anyOf: [{ type: "number", minimum: 0, maximum: 10000 }, { type: "null" }] }, block: { type: "string", maxLength: 20 }, number: { type: "string", maxLength: 200 }, printed_label: { type: "string", maxLength: 600 },
    },
    // The API refuses oneOf/anyOf/allOf at the top of an input schema (400 on
    // the first live cut conversation, 2026-10-07). Which fields each purpose
    // needs is stated in the description and enforced by parseCutInput.
  },
} as const;
export function projectPictureUrls(draft: Pick<ProjectDraft, "project">): Set<string> {
  const p = draft.project;
  return new Set([p.image, ...p.gallery.map(x => x.src), ...p.plans.map(x => x.planImage), ...p.layoutImages.map(x => x.image)].filter(Boolean));
}
export function applyPictureCut(draft: ProjectDraft, cut: CutInput, url: string) {
  const working = structuredClone(draft);
  const old = cut.replace_image;
  if (old) {
    const matches = cut.purpose === "photo" ? working.project.image === old || working.project.gallery.some(x => x.src === old)
      : cut.purpose === "plan" ? working.project.plans.some(x => x.boardPlan === cut.boardPlan && x.planImage === old)
      : working.project.layoutImages.some(x => x.image === old && x.block === cut.block);
    if (!matches) throw new Error("შესაცვლელი სურათი შეიცვალა. შეთავაზება გადაამოწმეთ.");
    if (cut.purpose === "photo") {
      if (working.project.image === old) { if (!cut.main) throw new Error("მთავარი ფოტო მთავარ ფოტოდ შეცვალეთ."); working.project.image = ""; }
      working.project.gallery = working.project.gallery.filter(x => x.src !== old);
    } else if (cut.purpose === "drawing") {
      working.project.layoutImages = working.project.layoutImages.filter(x => !(x.image === old && x.block === cut.block));
      working.drawingConfirmations = working.drawingConfirmations.filter(x => !(x.image === old && x.block === cut.block));
    }
  }
  if (cut.purpose === "photo") return addPhotos(working, { photos: [{ src: url, kind: cut.kind }], ...(cut.main ? { main: url } : {}) });
  if (cut.purpose === "drawing") return addLayoutImages(working, { drawings: [{ image: url, areaSqm: cut.areaSqm, block: cut.block, number: cut.number, ...(cut.printed_label ? { printed_label: cut.printed_label } : {}) }] });
  const plan = working.project.plans.find(x => x.boardPlan === cut.boardPlan);
  if (!plan) throw new Error("ჯერ ბინების გეგმარება მიუთითეთ.");
  return setPlanNames(working, { plans: [{ boardPlan: cut.boardPlan, name: plan.name, planImage: url, id: plan.id }] });
}
