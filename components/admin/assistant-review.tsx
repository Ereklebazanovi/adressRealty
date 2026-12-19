"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { Building2, Check, ChevronDown } from "lucide-react";
import type { ProjectDraft, DrawingConfirmation } from "@/lib/project-draft";
import { UNIT_STATUSES } from "@/lib/availability";
import { reviewOf, statusName } from "@/lib/assistant-review";
import { ProjectCardHeading, ProjectCardPrice } from "@/components/project/project-card-content";
import { pick } from "@/lib/i18n";
import { planBadgeLabels } from "@/lib/data";
import { formatAmount } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import type { PictureCut } from "@/lib/assistant-cuts";
import { pictureQuestion } from "@/lib/assistant-questions";
import { AssistantPictures } from "./assistant-pictures";
import { confirmedProjectHref } from "@/lib/assistant-copy";
import { ui } from "./copy";

/** A proposal reads like the public card and the facts under its photo,
 * without links or lead capture. What is missing is listed first, each with
 * what to write in the chat (2026-10-16), and the description is open.
 * Open questions are listed read-only: the chat is the one place to answer
 * (2026-10-16). Emin answered three questions in boxes here that recorded
 * words without changing facts, and publication stayed blocked.
 * Apartments, plans and access stay folded. Missing facts used to appear only
 * after the office tried the final action, and a bare label ("developer")
 * did not say where or how to answer it. The footer cannot shrink into the long preview: founders
 * need the confirmation visible before they scroll. Protected photos use
 * the same broker preview as the editor. */
function PreviewPhoto({ source, alt, contain = false, large = false }: { source: string; alt: string; contain?: boolean; large?: boolean }) {
  const { user } = useAuth(), [protectedPhoto, setProtectedPhoto] = useState<{ source: string; url: string } | null>(null);
  const protectedSource = source.includes("/image/authenticated/");
  useEffect(() => {
    if (!protectedSource || !user) return;
    const controller = new AbortController(); let url: string | undefined;
    void user.getIdToken().then(token => fetch("/api/cloudinary/preview", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ source }), signal: controller.signal }))
      .then(async response => { if (response.ok) { url = URL.createObjectURL(await response.blob()); if (!controller.signal.aborted) setProtectedPhoto({ source, url }); } }).catch(() => {});
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [user, source, protectedSource]);
  const src = protectedSource ? protectedPhoto?.source === source ? protectedPhoto.url : "" : source;
  return <div className={`relative ${large ? "h-[70dvh]" : "aspect-3/2"} overflow-hidden bg-surface-2`}>{src ? <Image src={src} alt={alt} fill unoptimized sizes="400px" className={contain ? "object-contain" : "object-cover"}/> : <div className="flex h-full items-center justify-center text-petrol/70"><Building2 className="size-9" strokeWidth={1}/></div>}</div>;
}
function Detail({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return <details open={open} className="group border-t border-rule py-4"><summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">{title}<ChevronDown className="size-4 text-petrol/70 transition-transform group-open:rotate-180"/></summary><div className="mt-4 space-y-3 text-sm text-petrol/90">{children}</div></details>;
}
export function AssistantReview({ draft, cuts = [], busy, closed, published, onConfirm, onDrawing, onConfigure, onRemove, onRecut, onDrawings, bad, onBad }: {
  draft: ProjectDraft; busy: boolean; closed: boolean; published: boolean;
  cuts?: PictureCut[];
  onConfirm(): void; onDrawing(drawing: DrawingConfirmation): void;
  onConfigure(input: { slug?: string; visibility?: "public" | "vip" }): void;
  onRemove(image: string): void; onRecut(message: string): void;
  onDrawings(flags: DrawingConfirmation[], badImages: string[]): void;
  bad: Record<string, string>; onBad(value: Record<string, string>): void;
}) {
  const review = reviewOf(draft), [link, setLink] = useState(draft.slug), p = review.p;
  const fromPrice = review.summary.fromPriceUsd;
  const provenance = (url: string) => { const cut = cuts.find(c => c.url === url); return cut ? <p className="mt-2 break-words text-xs text-petrol/70">{cut.name} · გვერდი {cut.page} · {cut.input.purpose === "drawing" ? "ბინის ნახაზი" : cut.input.purpose === "plan" ? "გეგმარების სურათი" : "პროექტის ფოტო"}</p> : null; };
  return <section aria-label="პროექტის შემოწმება" className="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <p className="mb-4 text-xs font-medium text-petrol/70">{draft.kind === "edit" ? "იყო → იქნება" : "პროექტის შეთავაზება"}</p>
      {p.pricesHidden && <p className="mb-4 rounded-lg border border-rule bg-surface-2 p-3 text-sm leading-relaxed text-petrol/80">{ui.pricesHiddenNote}</p>}
      {!published && !!review.missing.length && <div className="mb-5 space-y-3 rounded-xl border border-brand-600/40 bg-surface-2 p-4" data-missing><p className="text-sm font-medium">განთავსებამდე აკლია</p><ul className="space-y-2.5 text-sm leading-relaxed">{review.missing.map(m => <li key={m.label}><span className="font-medium">{m.label}.</span> <span className="text-petrol/80">{m.hint}</span></li>)}</ul></div>}
      {draft.kind === "edit" && <div className="my-5 space-y-3 text-sm leading-relaxed">{[...review.projectChanges, ...review.apartmentChanges].map((c, i) => <p key={i}>{c}</p>)}{!review.projectChanges.length && !review.apartmentChanges.length && <p className="text-petrol/70">ცვლილება ჯერ არ არის</p>}</div>}
      {!!draft.questions.filter(q => q.answer === null).length && <div className="mb-5 space-y-3 rounded-xl border border-rule bg-surface-2 p-4"><p className="text-sm font-medium">ასისტენტის კითხვები</p><ul className="list-inside list-disc space-y-2 text-sm leading-relaxed">{draft.questions.filter(q => q.answer === null).map(q => <li key={q.id}>{q.question}</li>)}</ul><p className="text-xs leading-relaxed text-petrol/70">უპასუხეთ ჩატში. პასუხი პროექტის მონაცემებს იქვე შეცვლის.</p></div>}
      {draft.questions.some(q => q.answer === null && pictureQuestion(q)) && <p className="mb-5 text-sm leading-relaxed text-petrol/70">სურათების საკითხი შეგიძლიათ მოგვიანებით გადაწყვიტოთ. მონაცემების დადასტურებისას არსებული სურათები დარჩება.</p>}
      {draft.questions.some(q => q.answer !== null) && <Detail title="შენახული პასუხები">{draft.questions.filter(q => q.answer !== null).map(q => <p key={q.id}>{q.question}<br/><span className="text-petrol/70">პასუხი: {q.answer}</span></p>)}</Detail>}
      <article className="overflow-hidden rounded-2xl border border-rule bg-surface">
        <PreviewPhoto source={p.image} alt={pick(p.imageAlt, "ka") || p.name}/>
        {p.image && <div className="px-5">{provenance(p.image)}</div>}
        <div className="p-5"><ProjectCardHeading developer={p.developer} name={p.name || "ახალი პროექტი"} location={pick(p.location, "ka")} district={pick(p.district, "ka")} highlight={pick(p.highlight, "ka")} compact/>
          <ProjectCardPrice supplement={fromPrice ? "-დან" : undefined}>{fromPrice ? `$${formatAmount(fromPrice)}` : "ფასი მოთხოვნით"}</ProjectCardPrice>
          {/* The public page leads with these facts under the photo. */}
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-rule pt-4 text-sm sm:grid-cols-3">{[["ჩაბარება", review.fields.find(f => f.field === "handover")?.value || "-"], ["სართულები", p.floors ? String(p.floors) : "-"], ...(p.parking ? [["პარკინგი", `${p.parking.spaces} ადგილი`]] : [])].map(([label, value]) => <div key={label}><dt className="text-[11px] text-petrol/70">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}</dl>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-rule pt-4 sm:grid-cols-4">{UNIT_STATUSES.map(s => <div key={s}><p className="text-lg font-medium tabular-nums">{review.counts[s]}</p><p className="mt-1 text-[11px] text-petrol/70">{statusName(s)}</p></div>)}</div>
        </div>
      </article>
      <div className="mt-5">
        <AssistantPictures draft={draft} cuts={cuts} busy={busy} closed={closed} Photo={PreviewPhoto} onRemove={onRemove} onRecut={onRecut} onDrawing={onDrawing} onDrawings={onDrawings} bad={bad} onBad={onBad}/>
        {!!draft.units.length && <Detail title={`ბლოკები და ბინები · ${review.counts.total}`}>{review.summary.blocks.map(b => <p key={b.block}>{b.block || "პროექტი"}: {b.total} ბინა · თავისუფალი {b.available}</p>)}<div className="max-h-60 overflow-auto"><table className="w-full text-xs"><thead><tr className="text-left text-petrol/70"><th className="py-2">ბინა</th><th>სართ.</th><th>გეგმარება</th><th>მ²</th><th>ფასი ($)</th><th>მდგომარეობა</th></tr></thead><tbody>{draft.units.map(u => <tr key={`${u.block}/${u.number}`} className="border-t border-rule"><td className="py-2">{u.block} {u.number}</td><td>{u.floor}</td><td>{u.plan}</td><td>{u.areaSqm}</td><td>{u.priceUsd?.toLocaleString() ?? "მოთხოვნით"}</td><td>{statusName(u.status)}</td></tr>)}</tbody></table></div></Detail>}
        {!!p.plans.length && <Detail title={`გეგმარებები · ${p.plans.length}`}>{p.plans.map(plan => <div key={plan.id}><p className="mt-2">{pick(plan.name, "ka")} · {plan.areaSqm} მ²-დან · {plan.priceFromUsd ? `$${formatAmount(plan.priceFromUsd)}-დან` : "ფასი მოთხოვნით"}</p>{!!plan.badges.length && <p className="mt-1 text-xs text-petrol/70">{plan.badges.map(badge => pick(planBadgeLabels[badge], "ka")).join(" · ")}</p>}</div>)}</Detail>}
        <Detail title="პროექტის შესახებ" open>{!!review.languages.length && <p className="text-xs leading-relaxed text-petrol/80">თარგმანი აკლია: {review.languages.join(", ")}. ჩატში დაწერეთ: თარგმნე ყველა ენაზე.</p>}{review.fields.filter(f => f.value && f.value !== "დასაზუსტებელია").map(f => <p key={f.field}>{f.label}: {f.value}</p>)}{!!p.pricePerSqmUsd && <p>საწყისი ფასი: ${formatAmount(p.pricePerSqmUsd)} / მ²</p>}{p.parking && <p>პარკინგი: {p.parking.spaces} ადგილი · {p.parking.areaSqm} მ² თითო ადგილზე · ${formatAmount(p.parking.priceUsd)} თითო ადგილზე</p>}{pick(p.highlight, "ka") && <p className="whitespace-pre-wrap leading-relaxed">{pick(p.highlight, "ka")}</p>}{pick(p.about, "ka") && <p className="whitespace-pre-wrap leading-relaxed">{pick(p.about, "ka")}</p>}</Detail>
        {draft.kind === "new" && !closed && <Detail title="ბმული და წვდომა"><form onSubmit={e => { e.preventDefault(); onConfigure({ slug: link }); }}><label className="block text-xs text-petrol/70">ბმულის ბოლო ნაწილი<input aria-label="ბმულის ბოლო ნაწილი" value={link} onChange={e => setLink(e.target.value)} disabled={busy} className="mt-2 w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm"/></label><button type="submit" disabled={busy || link === draft.slug} className="mt-2 text-xs font-medium text-brand-700 disabled:opacity-50">ბმულის შეცვლა</button></form><label className="flex cursor-pointer items-center justify-between gap-3 pt-2">მხოლოდ VIP<input aria-label="მხოლოდ VIP" type="checkbox" checked={p.visibility === "vip"} disabled={busy} onChange={e => onConfigure({ visibility: e.target.checked ? "vip" : "public" })} className="size-4 accent-brand-600"/></label></Detail>}
      </div>
    </div>
    <div className="sticky bottom-0 z-10 shrink-0 border-t border-rule bg-surface p-5">{!published && !review.canConfirm && <p className="mb-3 line-clamp-3 text-xs leading-relaxed text-petrol/80">აკლია: {review.blockers.slice(0, 3).join(" · ")}{review.blockers.length > 3 ? ` · კიდევ ${review.blockers.length - 3}` : ""}. რა დაწეროთ ჩატში, ზემოთ წერია.</p>}{published ? <div className="space-y-2 text-center"><p className="flex items-center justify-center gap-2 text-sm font-medium text-petrol/80"><Check className="size-4"/> განთავსდა</p><a href={confirmedProjectHref(draft.slug, p.visibility)} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand-700 underline underline-offset-4">{p.visibility === "vip" ? "VIP პროექტის გახსნა ოფისისთვის" : "პროექტის ნახვა საიტზე"}</a></div> : <><p className="mb-3 text-xs leading-relaxed text-petrol/70">საიტზე ცვლილება მხოლოდ დადასტურების შემდეგ გამოჩნდება.</p><button type="button" onClick={onConfirm} disabled={busy || closed} className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-on-brand disabled:opacity-50">{draft.kind === "new" ? "საიტზე განთავსება" : "ცვლილებების დადასტურება"}</button></>}</div>
  </section>;
}
