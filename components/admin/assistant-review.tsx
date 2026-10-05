"use client";

import { useState } from "react";
import type { ProjectDraft, DrawingConfirmation } from "@/lib/project-draft";
import { reviewOf, statusName } from "@/lib/assistant-review";
import { pick } from "@/lib/i18n";
import { ImageUpload } from "./image-upload";

/** Review remains useful when a call stops: it renders the durable proposal,
 * not a model's claim of success. Number confirmation is a separate broker
 * action, visually beside its printed evidence, before the final button. */
export function AssistantReview({ draft, busy, closed, onConfirm, onDrawing }: {
  draft: ProjectDraft; busy: boolean; closed: boolean;
  onConfirm(): void; onDrawing(drawing: DrawingConfirmation): void;
}) {
  const review = reviewOf(draft), [showAll, setShowAll] = useState(false);
  return <section aria-label="პროექტის შემოწმება" className="flex h-full min-h-0 flex-col bg-surface">
    <div className="border-b border-rule px-5 py-4">
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{draft.kind === "edit" ? "შემოთავაზებული ცვლილებები" : "პროექტის შეთავაზება"}</h2><span className="rounded-full bg-surface-2 px-2 py-1 text-xs text-petrol/80">{draft.project.visibility === "vip" ? "VIP" : "საჯარო"}</span></div>
      <p className="mt-1 text-xs text-petrol/70">დადასტურებამდე საიტზე არაფერი იცვლება</p>
    </div>
    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
      {draft.questions.some(q => q.answer === null) && <div className="rounded-lg border border-brand-600/30 bg-brand-600/5 p-4"><h3 className="mb-2 text-sm font-semibold">ოფისის პასუხი საჭიროა</h3><ul className="space-y-3 text-sm text-petrol/90">{draft.questions.filter(q => q.answer === null).map(q => <li key={q.id}>{q.question}<p className="mt-1 text-xs text-petrol/70">პასუხი ჩატში დაწერეთ</p></li>)}</ul></div>}
      {draft.kind === "edit" && <div><h3 className="mb-2 text-sm font-semibold">რა შეიცვლება</h3><ul className="space-y-2 text-sm text-petrol/90">{[...review.projectChanges, ...review.apartmentChanges].map((c, i) => <li key={i}>{c}</li>)}</ul>{!review.projectChanges.length && !review.apartmentChanges.length && <p className="text-sm text-petrol/70">ცვლილება ჯერ არ არის</p>}</div>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-sm">{review.fields.map(f => <div key={f.field} className="contents"><dt className="text-petrol/70">{f.label}</dt><dd className="break-words font-medium">{f.value || "დასაზუსტებელია"}</dd></div>)}</dl>
      <div><h3 className="mb-3 text-sm font-semibold">ბინები · {review.counts.total}</h3><div className="grid grid-cols-3 gap-2">{(["available", "reserved", "sold"] as const).map(s => <div key={s} className="rounded-lg bg-surface-2 p-3"><p className="text-lg font-semibold tabular-nums">{review.counts[s]}</p><p className="mt-1 text-[11px] text-petrol/70">{statusName(s)}</p></div>)}</div>
        {review.summary.blocks.map(b => <p key={b.block} className="mt-3 text-xs text-petrol/80">{b.block || "პროექტი"}: {b.total} ბინა · თავისუფალი {b.available} · დაჯავშნილი {b.reserved} · გაყიდული {b.sold}</p>)}
        {!!draft.units.length && <><button type="button" onClick={() => setShowAll(v => !v)} className="mt-3 text-xs font-medium text-brand-600">{showAll ? "სიის დახურვა" : "ბინების სიის ნახვა"}</button>{showAll && <div className="mt-2 max-h-60 overflow-auto"><table className="w-full text-xs"><thead><tr className="text-left text-petrol/70"><th className="py-2">ბინა</th><th>მ²</th><th>ფასი ($)</th><th>მდგომარეობა</th></tr></thead><tbody>{draft.units.map(u => <tr key={`${u.block}/${u.number}`} className="border-t border-rule"><td className="py-2">{u.block} {u.number}</td><td>{u.areaSqm}</td><td>{u.priceUsd?.toLocaleString() ?? "მოთხოვნით"}</td><td>{statusName(u.status)}</td></tr>)}</tbody></table></div>}</>}
      </div>
      {!!review.p.plans.length && <div><h3 className="mb-2 text-sm font-semibold">გეგმარებები</h3>{review.p.plans.map(p => <p key={p.id} className="mt-2 text-sm text-petrol/90">{pick(p.name, "ka")} · {p.areaSqm} მ²-დან · {p.priceFromUsd ? `$${p.priceFromUsd.toLocaleString()}-დან` : "ფასი მოთხოვნით"}</p>)}</div>}
      {(draft.project.image || draft.project.gallery.length > 0) && <div className="space-y-3"><h3 className="text-sm font-semibold">ფოტოები · {draft.project.gallery.length}</h3><ImageUpload value={draft.project.image} onUploaded={() => {}} label="მთავარი ფოტო" disabled aspect="wide" vip={draft.project.visibility === "vip"} />{draft.project.gallery.filter(g => g.src !== draft.project.image).map(g => <ImageUpload key={g.src} value={g.src} onUploaded={() => {}} label="პროექტის ფოტო" disabled aspect="wide" vip={draft.project.visibility === "vip"} />)}</div>}
      {!!draft.project.layoutImages.length && <div className="space-y-4"><h3 className="text-sm font-semibold">ნახაზები · {draft.project.layoutImages.length}</h3>{draft.project.layoutImages.map(d => {
        const flag = draft.drawingConfirmations.find(f => f.image === d.image && f.block === d.block);
        return <div key={`${d.image}/${d.block}`} className="rounded-lg border border-rule p-3"><ImageUpload value={d.image} onUploaded={() => {}} label={`${d.block} ${d.areaSqm ?? ""} მ²`} disabled vip={draft.project.visibility === "vip"} />{flag && <><p className="mt-2 text-xs text-petrol/90">წარწერა: {flag.printedLabel}</p><p className="mt-1 text-xs text-petrol/80">ბინები: {flag.proposedNumbers}</p>{!flag.confirmed && <button type="button" disabled={busy || closed} onClick={() => onDrawing(flag)} className="mt-3 rounded border border-rule px-3 py-2 text-xs font-medium disabled:opacity-50">ვადასტურებ ნახაზზე ამ ნომრებს</button>}</>}</div>;
      })}</div>}
      {(["about", "highlight", "imageAlt"] as const).map(field => <div key={field}><h3 className="mb-2 text-sm font-semibold">{{ about: "აღწერა", highlight: "პირობები", imageAlt: "ფოტოს აღწერა" }[field]}</h3><p className="whitespace-pre-wrap text-sm leading-relaxed text-petrol/90">{pick(draft.project[field], "ka") || "დასაზუსტებელია"}</p></div>)}
      {!!review.problems.length && <div className="rounded-lg border border-rule bg-surface-2 p-4"><h3 className="mb-2 text-sm font-semibold">დასასრულებელია</h3><ul className="list-inside list-disc space-y-2 text-sm text-petrol/90">{review.problems.map(p => <li key={p}>{p}</li>)}</ul></div>}
    </div>
    <div className="border-t border-rule bg-surface px-5 py-4"><button type="button" onClick={onConfirm} disabled={busy || closed || !review.canConfirm} className="w-full rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-on-brand disabled:cursor-not-allowed disabled:opacity-50">{closed ? "საუბარი დასრულებულია" : draft.kind === "new" ? "საიტზე განთავსება" : "ცვლილებების დადასტურება"}</button></div>
  </section>;
}
