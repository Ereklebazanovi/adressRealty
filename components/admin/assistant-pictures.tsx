"use client";

import { useState, type ComponentType } from "react";
import { ChevronDown, Check } from "lucide-react";
import { pick } from "@/lib/i18n";
import { CATALOGUE_DRAWING_LABEL, PUBLISHED_DRAWING_LABEL, type ProjectDraft, type DrawingConfirmation } from "@/lib/project-draft";
import type { PictureCut } from "@/lib/assistant-cuts";
import { BAD_PICTURE_REASONS, PICTURE_STATUS, pictureStatus, pictureFeedback } from "@/lib/assistant-picture-review";
import { AssistantDialog } from "./assistant-dialog";

/** All proposal pictures share one visible review surface. Bulk confirmation
 * is a selection of the drawings in this open grid, never a blanket approval
 * of hidden, doubtful, unchecked or office-flagged drawings. */
export function AssistantPictures({ draft, cuts, busy, closed, Photo, onRemove, onRecut, onDrawing, onDrawings, bad, onBad }: {
  draft: ProjectDraft; cuts: PictureCut[]; busy: boolean; closed: boolean;
  Photo: ComponentType<{ source: string; alt: string; contain?: boolean; large?: boolean }>;
  onRemove(image: string): void; onRecut(message: string): void; onDrawing(flag: DrawingConfirmation): void;
  onDrawings(flags: DrawingConfirmation[], badImages: string[]): void;
  bad: Record<string, string>; onBad(value: Record<string, string>): void;
}) {
  const p = draft.project;
  const [large, setLarge] = useState<{ image: string; caption: string } | null>(null);
  const setBad = (update: (value: Record<string, string>) => Record<string, string>) => onBad(update(bad));
  const kinds: Record<string, string> = { exterior: "ექსტერიერი", interior: "ინტერიერი", amenity: "ინფრასტრუქტურა", view: "ხედი", plan: "გეგმა", other: "ფოტო" };
  const pictures = [
    ...(p.image ? [{ image: p.image, caption: "მთავარი ფოტო", block: null }] : []),
    ...p.gallery.map(x => ({ image: x.src, caption: kinds[x.kind] ?? "ფოტო", block: null })),
    ...p.plans.filter(x => x.planImage).map(x => ({ image: x.planImage, caption: pick(x.name, "ka"), block: null })),
    ...p.layoutImages.map(x => { const flag = draft.drawingConfirmations.find(f => f.image === x.image && f.block === x.block); return { image: x.image, block: x.block, caption: `${x.block} ${flag?.proposedNumbers || x.number || (x.areaSqm ? `${x.areaSqm} მ²` : "ნახაზი")}`.trim() }; }),
  ];
  const eligible = draft.drawingConfirmations.filter(f => !f.confirmed && pictures.some(p => p.image === f.image && p.block === f.block) && !bad[f.image] && ["ok", "recut"].includes(pictureStatus(cuts.find(c => c.url === f.image))));
  const selectedBad = pictures.filter(p => bad[p.image]);
  const message = pictureFeedback(selectedBad.map(p => ({ ...p, reason: bad[p.image] })));
  const before = (image: string) => {
    if (!draft.base) return "";
    let cut = cuts.find(c => c.url === image), old = cut?.input.replace_image;
    const seen = new Set<string>();
    while (old && !seen.has(old)) { seen.add(old); cut = cuts.find(c => c.url === old); if (!cut?.input.replace_image) break; old = cut.input.replace_image; }
    return old || (p.image === image && draft.base.project.image !== image ? draft.base.project.image : "");
  };
  if (!pictures.length) return null;
  return <>
    <details key={pictures.map(p => p.image).join("|")} open className="group border-t border-rule py-4" data-picture-grid>
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">სურათები · {pictures.length}<ChevronDown className="size-4 text-petrol/70 group-open:rotate-180"/></summary>
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-3">
        {pictures.map((p, index) => {
          const cut = cuts.find(c => c.url === p.image), status = pictureStatus(cut), flag = draft.drawingConfirmations.find(f => f.image === p.image && f.block === p.block), old = before(p.image);
          return <article key={`${p.image}/${index}`} data-picture={p.caption} className="min-w-0 overflow-hidden rounded-xl border border-rule bg-surface">
            <button type="button" aria-label={`${p.caption}: გადიდება`} onClick={() => setLarge(p)} className="block w-full"><Photo source={p.image} alt={p.caption} contain/></button>
            <div className="space-y-2 p-2.5">
              <p className="break-words text-sm font-medium">{p.caption}</p>
              {/* A status belongs to a picture cut in this conversation. One already
                  on the site was never part of a check, and "unchecked" on it read
                  as something left to do (the first office test, 2026-10-08). */}
              {cut && <span className={`inline-block rounded-md px-1.5 py-1 text-[10px] leading-relaxed ${status === "ok" ? "bg-petrol/10 text-petrol" : "bg-surface-2 text-petrol/80"}`}>{PICTURE_STATUS[status]}</span>}
              {status === "doubtful" && <p className="text-xs leading-relaxed text-petrol/80">{cut?.review?.reason}</p>}
              {cut && <p className="break-words text-[10px] leading-relaxed text-petrol/70">{cut.name} · გვერდი {cut.page}</p>}
              {flag && flag.printedLabel !== PUBLISHED_DRAWING_LABEL && <p className="break-words text-xs text-petrol/80">{flag.printedLabel === CATALOGUE_DRAWING_LABEL ? `დეველოპერის კატალოგიდან: ${flag.proposedNumbers}` : `წარწერა: ${flag.printedLabel}`}</p>}
              {old && <details><summary className="cursor-pointer text-xs text-petrol/80">იყო → იქნება</summary><div className="mt-2 grid grid-cols-2 gap-1"><button type="button" aria-label={`${p.caption}: იყო`} onClick={() => setLarge({ image: old, caption: `${p.caption}: იყო` })}><Photo source={old} alt="იყო" contain/></button><button type="button" aria-label={`${p.caption}: იქნება`} onClick={() => setLarge(p)}><Photo source={p.image} alt="იქნება" contain/></button></div></details>}
              {!closed && <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={busy} aria-pressed={!!bad[p.image]} onClick={() => setBad(v => { const next = { ...v }; if (next[p.image]) delete next[p.image]; else next[p.image] = BAD_PICTURE_REASONS[0]; return next; })} className="rounded-lg border border-rule px-2 py-1.5 text-xs disabled:opacity-50">ცუდია</button><button type="button" disabled={busy} onClick={() => onRemove(p.image)} className="px-1 py-1.5 text-xs text-danger disabled:opacity-50">წაშლა</button></div>}
              {bad[p.image] && <div className="flex flex-wrap gap-1" aria-label={`${p.caption}: მიზეზი`}>{BAD_PICTURE_REASONS.map(reason => <button type="button" key={reason} disabled={busy || closed} aria-pressed={bad[p.image] === reason} onClick={() => setBad(v => ({ ...v, [p.image]: reason }))} className={`rounded-lg border px-2 py-1.5 text-left text-xs ${bad[p.image] === reason ? "border-brand-600 bg-brand-600/10 text-petrol" : "border-rule text-petrol/80"}`}>{reason}</button>)}</div>}
              {flag && (flag.confirmed ? <p className="flex items-center gap-1 text-xs text-petrol/80"><Check className="size-3"/> ნომრები დადასტურებულია</p> : <button type="button" disabled={busy || closed} onClick={() => onDrawing(flag)} className="rounded-lg border border-rule px-2 py-2 text-left text-xs disabled:opacity-50">ვადასტურებ ნახაზზე ამ ნომრებს</button>)}
            </div>
          </article>;
        })}
      </div>
      {!!eligible.length && !closed && <button type="button" disabled={busy} onClick={() => onDrawings(eligible, Object.keys(bad))} className="mt-4 w-full rounded-xl border border-rule px-3 py-3 text-sm font-medium disabled:opacity-50">ვადასტურებ ნომრებს {eligible.length} ნახაზზე</button>}
      {!!selectedBad.length && !closed && <div className="mt-4 space-y-3"><p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-petrol/80" data-picture-message>{message}</p><button type="button" disabled={busy} onClick={() => onRecut(message)} className="w-full rounded-xl bg-brand-600 px-3 py-3 text-sm font-medium text-on-brand disabled:opacity-50">ხელახლა ამოჭრა ({selectedBad.length})</button></div>}
    </details>
    <AssistantDialog open={!!large} title={large?.caption ?? "სურათი"} onClose={() => setLarge(null)} large>{large && <Photo source={large.image} alt={large.caption} contain large/>}</AssistantDialog>
  </>;
}
