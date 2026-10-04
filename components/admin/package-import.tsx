"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AvailabilityUnit } from "@/lib/availability";
import { packageReviewInput } from "@/lib/ai-import-review";
import { AI_IMPORT_CAP_USD, AI_MAX_PARTS, emptyExtraction, factDisplay, factLabel, proposedFacts, reconcileExtractions, resolveAiBoard, sourceText, type AiDrawing, type AiExtraction, type AiUsage } from "@/lib/ai-import";
import { flattenPackageImage, freeWorkbook, preparePackage, renderPackagePage, selectedParts, type PreparedPackage } from "@/lib/ai-import-prepare";
import type { LayoutImage } from "@/lib/data";
import { layoutMatchFor } from "@/lib/layout-images";
import { type ProjectDoc } from "@/lib/projects";
import { AvailabilityImport, type ReviewInput } from "./availability-import";
import { useAuth } from "./auth-provider";
import { uploadReviewedDrawing } from "./image-upload";
import { Button, Callout } from "./ui";

/**
 * Reading, spending approval, then human review are separate states. Only
 * the ordinary board review can invoke onApply; project/drawing suggestions
 * edit a local form and use its existing save/publication action afterwards.
 */
type QuoteResult = { ticket: string; reserve: number; input: number; maxOutput: number };
type ReadResult = { extraction?: AiExtraction; usage: AiUsage; cost: number | null; reserved?: number; run: string; error?: string };
type Result = { extraction: AiExtraction; input: ReviewInput; paid: number; unknown: number };
const dollars = (micro: number) => `$${(micro / 1_000_000).toFixed(7)}`;
const control = "min-h-11 rounded-md border border-rule bg-surface px-3 py-2 text-sm text-petrol";

export function PackageImport({ current, onApply, onFacts, onDrawing, vip, disabled = false, applyLabel }: {
  current: readonly AvailabilityUnit[];
  onApply: (units: AvailabilityUnit[], fileName: string, basis: AvailabilityUnit[]) => Promise<void>;
  onFacts?: (facts: Partial<ProjectDoc>, fields: string[]) => void;
  onDrawing?: (drawing: LayoutImage) => void;
  vip: boolean;
  disabled?: boolean;
  applyLabel?: string;
}) {
  const { user } = useAuth();
  const [pkg, setPkg] = useState<PreparedPackage | null>(null), [result, setResult] = useState<Result | null>(null);
  const [estimate, setEstimate] = useState<{ quotes: QuoteResult[]; run: string; ceiling: number } | null>(null);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(""), [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [paid, setPaid] = useState(0), [unknown, setUnknown] = useState(0);
  const [factSelection, setFactSelection] = useState<Record<string, number>>({});
  const [previewUnits, setPreviewUnits] = useState<AvailabilityUnit[]>([]), [workbookQuestions, setWorkbookQuestions] = useState(0);
  const preview = useCallback((units: AvailabilityUnit[], questions: number) => { setPreviewUnits(units); setWorkbookQuestions(questions); },[]);
  const basis = useRef<AvailabilityUnit[]>([]), abort = useRef<AbortController | null>(null);
  const locked = disabled || busy;
  const resolved = useMemo(() => result ? resolveAiBoard(result.extraction, answers) : null, [result, answers]);
  const parsedFacts = useMemo(() => {
    const issues = result ? [...result.extraction.issues] : [];
    const chosen = result?.extraction.facts.filter((f, i) => factSelection[f.field] === i) ?? [];
    return { facts: proposedFacts(chosen, issues), issues };
  }, [result, factSelection]);
  async function request(body: unknown, streaming = false): Promise<QuoteResult | { ticket: string; ceiling: number } | ReadResult> {
    if (!user) throw new Error("შედით ოფისის ანგარიშით.");
    const response = await fetch("/api/admin/ai-import", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify(body), signal: abort.current?.signal });
    if (!response.ok || !streaming) {
      const value = await response.json();
      if (!response.ok || value.error) throw new Error(value.error || "წაკითხვა ვერ დაიწყო.");
      return value;
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("წაკითხვის პასუხი ვერ მივიღეთ.");
    const decoder = new TextDecoder(); let buffer = "", final: ReadResult | undefined;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n"); buffer = lines.pop()!;
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.type === "result") final = event;
        // Per-file progress is clearer than displaying raw generated text or
        // reasoning, which may be incomplete or contain unreviewed claims.
      }
    }
    if (!final) throw new Error("კავშირი შეწყდა. ხარჯის ზუსტი პასუხი ვერ მივიღეთ; წაკითხვას ავტომატურად არ გავიმეორებთ.");
    return final;
  }
  async function choose(files: File[]) {
    setBusy(true); setError(""); setResult(null); setEstimate(null); setAnswers({}); setFactSelection({}); setPaid(0); setUnknown(0); basis.current = [...current];
    try { setPkg(await preparePackage(files, setProgress)); }
    catch (e) { setPkg(null); setError(e instanceof Error ? e.message : "ფაილები ვერ მომზადდა."); }
    finally { setBusy(false); setProgress(""); }
  }
  const invalidate = () => { setEstimate(null); setResult(null); setAnswers({}); };
  function reviewInput(p: PreparedPackage, extraction: AiExtraction): ReviewInput {
    return packageReviewInput(p,extraction,basis.current);
  }
  async function estimatePackage() {
    if (!pkg) return;
    const free = freeWorkbook(pkg);
    if (free) { setResult({ extraction: emptyExtraction(), input: { ...free, basis: [...basis.current] }, paid: 0, unknown: 0 }); setProgress("ცხრილი დამატებითი ხარჯის გარეშე წავიკითხეთ."); return; }
    setBusy(true); setError(""); abort.current = new AbortController();
    try {
      const quotes: QuoteResult[] = [];
      const parts = selectedParts(pkg);
      if (!parts.length) throw new Error("აირჩიეთ ერთი წასაკითხი ფაილი ან ფურცელი მაინც.");
      if (parts.length>AI_MAX_PARTS) throw new Error("არჩეულია 24-ზე მეტი ნაწილი. ქვემოთ მოხსენით არასაჭირო გვერდები ან ფაილები და ნაწილებად გააგრძელეთ.");
      for (const [i, part] of parts.entries()) { setProgress(`ფასის შეფასება: ${i + 1}/${parts.length} · ${part.name}`); quotes.push(await request({ action: "quote", part }) as QuoteResult); }
      const plan = await request({ action: "begin", quotes: quotes.map(q => q.ticket) }) as { ticket: string; ceiling: number };
      setEstimate({ quotes, run: plan.ticket, ceiling: plan.ceiling });
    } catch (e) { setError(e instanceof Error ? e.message : "ფასი ვერ შევაფასეთ."); }
    finally { setBusy(false); setProgress(""); abort.current = null; }
  }
  async function readPackage() {
    if (!pkg || !estimate) return;
    setBusy(true); setError(""); abort.current = new AbortController();
    let spent = 0, uncertain = 0, run = estimate.run, pendingReserve = 0;
    try {
      const extractions: AiExtraction[] = [], parts = selectedParts(pkg);
      for (const [i, part] of parts.entries()) {
        setProgress(`იკითხება ${i + 1}/${parts.length}: ${part.name}${part.page ? ` · გვერდი ${part.page}` : ""}`);
        pendingReserve = estimate.quotes[i].reserve;
        const r = await request({ action: "read", part, quote: estimate.quotes[i].ticket, run }, true) as ReadResult;
        pendingReserve = 0; run = r.run;
        if (r.cost === null) uncertain += r.reserved ?? estimate.quotes[i].reserve; else spent += r.cost;
        setPaid(spent); setUnknown(uncertain);
        if (r.error || !r.extraction) throw new Error(r.error || "ნაწილი ვერ წავიკითხეთ.");
        extractions.push(r.extraction);
      }
      setProgress("ვადარებთ ფაილებს და ვამზადებთ საერთო შემოთავაზებას...");
      const files = pkg.files.filter(f => f.enabled).map(f => ({ id: f.id, name: f.name }));
      const quote = await request({ action: "quote", kind: "reconcile", files, extractions }) as QuoteResult;
      pendingReserve = quote.reserve;
      const reconciled = await request({ action: "read", kind: "reconcile", files, extractions, quote: quote.ticket, run }, true) as ReadResult;
      pendingReserve = 0;
      if (reconciled.cost === null) uncertain += reconciled.reserved ?? quote.reserve; else spent += reconciled.cost;
      setPaid(spent); setUnknown(uncertain);
      if (reconciled.error || !reconciled.extraction) throw new Error(reconciled.error || "ფაილები ვერ შევადარეთ.");
      const combined = reconcileExtractions(extractions,reconciled.extraction);
      setResult({ extraction: combined, input: reviewInput(pkg, combined), paid: spent, unknown: uncertain });
      setEstimate(null);
    } catch (e) {
      if (pendingReserve) { uncertain += pendingReserve; setUnknown(uncertain); }
      setError(e instanceof Error ? e.message : "წაკითხვა ვერ დასრულდა."); setEstimate(null);
    } finally { setBusy(false); setProgress(""); abort.current = null; }
  }
  return <div className="space-y-4">
    <p className="text-sm leading-relaxed text-petrol/80">აირჩიეთ დეველოპერის ფაილები ერთად: Excel, CSV, PDF და სურათები. წაკითხვა მხოლოდ შესამოწმებელ შემოთავაზებას ამზადებს. საიტზე მონაცემებს თქვენი დადასტურება ცვლის.</p>
    <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!locked) void choose(Array.from(e.dataTransfer.files)); }} className="rounded-lg border border-dashed border-rule bg-surface p-4">
      <label className="flex min-h-11 w-fit cursor-pointer items-center rounded-md bg-brand-600 px-4 py-2 text-sm text-on-brand">ფაილების არჩევა ან აქ ჩამოგდება
        <input aria-label="დეველოპერის ფაილები" type="file" multiple accept=".xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp" disabled={locked} className="sr-only" onChange={e => { void choose(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      </label>
    </div>
    {progress && <p role="status" className="text-sm text-petrol">{progress}</p>}
    {error && <Callout tone="danger">{error}</Callout>}
    {(paid > 0 || unknown > 0) && <p className="text-sm font-medium text-petrol">წაკითხვის ხარჯი: {dollars(paid)}{unknown > 0 && ` · შეწყვეტილი წაკითხვის ზუსტი ხარჯი უცნობია (დარეზერვებულია მაქსიმუმ ${dollars(unknown)}).`}</p>}
    {pkg && !result && <>
      <ul className="space-y-2 text-sm text-petrol">{pkg.files.map(f => <li key={f.id} className="rounded-md border border-rule p-3">
        <label className="flex min-h-9 items-center gap-3"><input type="checkbox" checked={f.enabled} disabled={locked} onChange={e => { invalidate(); setPkg({ ...pkg, files: pkg.files.map(v => v.id === f.id ? { ...v, enabled: e.target.checked } : v) }); }} /><span className="break-all">{f.name} · {(f.original.size / 1024 / 1024).toFixed(2)} მბ</span></label>
        {f.enabled && pkg.parts.filter(p=>p.fileId===f.id).length>1 && <details className="ml-6"><summary className="cursor-pointer text-xs text-petrol/70">წასაკითხი გვერდების არჩევა</summary><div className="mt-2 grid grid-cols-3 gap-2">{pkg.parts.filter(p=>p.fileId===f.id).map(p=><label key={p.id} className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={!pkg.excludedParts?.includes(p.id)} disabled={locked} onChange={e=>{invalidate();setPkg({...pkg,excludedParts:e.target.checked ? pkg.excludedParts?.filter(id=>id!==p.id) : [...(pkg.excludedParts??[]),p.id]});}}/>გვერდი {p.page}</label>)}</div></details>}
        {pkg.workbooks.filter(w => w.fileId === f.id && f.enabled).map(w => <div key={w.fileId} className="ml-6 space-y-1">{w.sheets.map((s, i) => <label key={s.name} className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={w.choices[i].enabled} disabled={locked} onChange={e => { invalidate(); setPkg({ ...pkg, workbooks: pkg.workbooks.map(book => book === w ? { ...w, choices: w.choices.map((c, n) => n === i ? { ...c, enabled: e.target.checked } : c) } : book) }); }} />{s.name} · {s.rows.length} რიგი{s.hidden ? " (დამალული)" : ""}</label>)}</div>)}
      </li>)}</ul>
      {!estimate && <div className="flex flex-wrap gap-2"><Button variant="primary" disabled={locked} onClick={() => void estimatePackage()}>ფასის შეფასება და წაკითხვა</Button><Button disabled={locked} onClick={() => {
        const input = reviewInput(pkg, emptyExtraction());
        if (!input.sheets.length || pkg.files.some(f => f.enabled && !pkg.workbooks.some(w => w.fileId === f.id))) { setError("ხელით წაკითხვა მხოლოდ Excel-სა და CSV-ზეა. PDF-სა და სურათებზე ჯერ ფასი შეაფასეთ."); return; }
        setResult({ extraction: emptyExtraction(), input, paid: 0, unknown: 0 });
      }}>ცხრილის ხელით შემოწმება (უფასო)</Button></div>}
      {estimate && <div className="space-y-3 rounded-lg border border-brand-600/40 bg-surface p-4 text-sm text-petrol"><p>შეფასებული მაქსიმალური ხარჯი: <strong>{dollars(estimate.ceiling)}</strong>. შედის ყველა არჩეული ნაწილის წაკითხვა და ფაილების შედარება. საბოლოო ხარჯი გამოყენებული მოცულობით დაითვლება. ერთი წაკითხვის ლიმიტია ${AI_IMPORT_CAP_USD}.</p><div className="flex gap-2"><Button variant="primary" disabled={locked} onClick={() => void readPackage()}>გაგრძელება ({dollars(estimate.ceiling)}-მდე)</Button><Button disabled={locked} onClick={() => setEstimate(null)}>გაუქმება</Button></div></div>}
    </>}
    {result && resolved && <>
      <p className="text-sm font-semibold text-petrol">შემოთავაზება მზადაა. ჯერ არაფერი შენახულა.</p>
      {resolved.questions.length > 0 && <div className="space-y-3 rounded-lg border border-brand-600/40 p-4"><p className="font-medium text-petrol">კითხვები ფაილებზე</p>{resolved.questions.map(q => <label key={q.id} className="block space-y-2 text-sm text-petrol">{q.prompt}<select className={control} value={answers[q.id] ?? ""} onChange={e => setAnswers({ ...answers, [q.id]: e.target.value })}><option value="">აირჩიეთ პასუხი</option>{q.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>)}</div>}
      {result.extraction.facts.length > 0 && onFacts && <details open className="rounded-lg border border-rule p-4"><summary className="cursor-pointer text-sm font-semibold text-petrol">პროექტის შემოთავაზებული მონაცემები</summary><p className="my-3 text-xs text-petrol/70">მონიშნეთ მხოლოდ გადამოწმებული ფაქტები. მდებარეობა, დასრულების ვადა და ინფრასტრუქტურა ცალკე დაადასტურეთ. ეს არჩევანი ფორმას შეავსებს; გამოქვეყნებასა და შენახვას შემდეგ დააჭერთ.</p><ul className="space-y-3">{result.extraction.facts.map((f, i) => {
        const issues: typeof parsedFacts.issues = [], parsed = proposedFacts([f], issues);
        return <li key={i} className="text-sm text-petrol"><label className="flex gap-3"><input type="checkbox" checked={factSelection[f.field] === i} disabled={Object.keys(parsed).length === 0 || locked} onChange={e => setFactSelection({ ...factSelection, [f.field]: e.target.checked ? i : -1 })} /><span><strong>{factLabel(f.field)} · შემოთავაზება</strong>: {Object.keys(parsed).length ? factDisplay(parsed[f.field as keyof ProjectDoc], f.field) : "მონაცემი ვერ შემოწმდა"}<span className="block text-xs text-petrol/70">{sourceText(f.source)}</span></span></label></li>;
      })}</ul><Button className="mt-4" disabled={locked || !Object.keys(parsedFacts.facts).length || resolved.questions.length > 0} onClick={() => onFacts(parsedFacts.facts, Object.keys(parsedFacts.facts))}>გადამოწმებული მონაცემებით ფორმის შევსება</Button></details>}
      {pkg && onDrawing && result.extraction.drawings.length > 0 && <DrawingReview drawings={result.extraction.drawings} pkg={pkg} units={previewUnits.length ? previewUnits : [...current]} vip={vip} disabled={locked || resolved.questions.length > 0 || workbookQuestions > 0} onKeep={onDrawing} />}
      {result.extraction.missing.length > 0 && <div className="space-y-2 rounded-lg border border-rule p-4"><p className="text-sm font-semibold text-petrol">დეველოპერთან მოსათხოვი</p><ul className="list-disc space-y-1 pl-5 text-sm text-petrol/80">{result.extraction.missing.map((m, i) => <li key={i}>{m}</li>)}</ul><Button onClick={() => {
        const text = result.extraction.missing.join("\n"), url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), link = document.createElement("a"); link.href = url; link.download = "developer-questions.txt"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>სიის ჩამოტვირთვა</Button></div>}
      {(result.input.sheets.length > 0 || resolved.board.units.length > 0 || resolved.board.issues.length > 0) && <AvailabilityImport key={JSON.stringify(answers)} current={current} initialInput={result.input} additionalBoard={resolved.board} disabled={locked || resolved.questions.length > 0} onApply={onApply} applyLabel={applyLabel} onPreview={preview} />}
      <Button disabled={locked} onClick={() => { setResult(null); setEstimate(null); setAnswers({}); }}>შემოთავაზების გაუქმება / სხვა ფაილები</Button>
    </>}
    {busy && <Button onClick={() => { abort.current?.abort(); }}>წაკითხვის შეწყვეტა</Button>}
  </div>;
}

function DrawingReview({ drawings, pkg, units, vip, disabled, onKeep }: { drawings: AiDrawing[]; pkg: PreparedPackage; units: AvailabilityUnit[]; vip: boolean; disabled: boolean; onKeep: (drawing: LayoutImage) => void }) {
  const { user } = useAuth();
  const [previews, setPreviews] = useState<Record<number, { url: string; file: File }>>({}), [confirmed, setConfirmed] = useState<Record<number, boolean>>({}), [kept, setKept] = useState<Record<number, boolean>>({}), [busy, setBusy] = useState<number | null>(null), [error, setError] = useState("");
  const previewUrls = useRef<string[]>([]);
  useEffect(() => () => previewUrls.current.forEach(url => URL.revokeObjectURL(url)), []);
  async function preview(i: number) {
    setBusy(i); setError("");
    try {
      const d = drawings[i], original = pkg.files.find(f => f.id === d.fileId)?.original;
      if (!original) throw new Error("ნახაზის ფაილი ვერ ვიპოვეთ.");
      const file = /\.pdf$/i.test(original.name) ? await renderPackagePage(original, d.page) : await flattenPackageImage(original);
      const url = URL.createObjectURL(file);
      previewUrls.current.push(url);
      setPreviews(old => ({ ...old, [i]: { file, url } }));
    } catch { setError("ნახაზის წინასწარი ნახვა ვერ მოხერხდა."); } finally { setBusy(null); }
  }
  async function keep(i: number) {
    if (!user || !previews[i] || !confirmed[i]) return;
    setBusy(i); setError("");
    try {
      const d = drawings[i], uploaded = await uploadReviewedDrawing(previews[i].file, await user.getIdToken(), vip);
      onKeep({ image: uploaded.url, areaSqm: d.areaSqm, block: d.block, number: d.printedNumbers.join(", ") }); setKept(old => ({ ...old, [i]: true }));
    } catch { setError("ნახაზი ვერ აიტვირთა. სცადეთ ხელახლა."); } finally { setBusy(null); }
  }
  return <details open className="rounded-lg border border-rule p-4"><summary className="cursor-pointer text-sm font-semibold text-petrol">შემოთავაზებული ნახაზები</summary>
    {error && <Callout tone="danger">{error}</Callout>}
    <ul className="mt-3 space-y-4">{drawings.map((d, i) => {
      const drawing = { image: "https://proposal.invalid/drawing", areaSqm: d.areaSqm, block: d.block, number: d.printedNumbers.join(", ") };
      const covered = units.filter(u => layoutMatchFor(u, [drawing]));
      const unmatched = d.printedNumbers.filter(n => !units.some(u => u.number.toLowerCase() === n.toLowerCase() && (!d.block || u.block.toLowerCase().startsWith(d.block.toLowerCase()))));
      return <li key={i} className="space-y-2 rounded-md border border-rule p-3 text-sm text-petrol"><p>{sourceText(d.source)} · {d.block || "საერთო"} · {d.areaSqm ?? "ფართი უცნობია"} მ²</p>
        <p className="text-xs text-petrol/70">{d.printedNumbers.length ? `ნახაზზე დაბეჭდილია: ${d.printedNumbers.join(", ")} · წაკითხული წარწერა: ${d.evidence}` : "მხოლოდ ფართით მსგავსი მაგალითი; ბინის საკუთარ ნახაზად არ გამოჩნდება."}</p>
        {unmatched.length > 0 && <p className="text-danger">ცხრილში ასეთი ნომერი არ არის: {unmatched.join(", ")}. გადაამოწმეთ დეველოპერთან.</p>}
        <p className="text-xs text-petrol/80">შესაფერისი ბინები: {covered.length ? covered.map(u => `${u.block} ${u.number} (${u.areaSqm} მ²)`).join(", ") : "ბინების ცხრილის დადასტურების შემდეგ გადაამოწმეთ"}</p>
        {previews[i] ? <><div className="max-h-96 overflow-auto">
          {/* Blob preview, deliberately local and never sent to an image optimiser. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previews[i].url} alt="შესამოწმებელი ნახაზი" className="max-h-96 w-full object-contain" />
        </div><label className="flex items-start gap-3"><input type="checkbox" checked={confirmed[i] ?? false} disabled={disabled || busy !== null || kept[i]} onChange={e => setConfirmed({ ...confirmed, [i]: e.target.checked })} />ნახაზი გადავამოწმე. {d.printedNumbers.length ? "ჩამოთვლილი ნომრები უშუალოდ ამ ნახაზზე წერია და სწორ ბინებს ეკუთვნის." : "მხოლოდ ფართით მსგავს მაგალითად დავტოვებ."}</label><Button disabled={disabled || busy !== null || !confirmed[i] || kept[i] || unmatched.length > 0} onClick={() => void keep(i)}>{kept[i] ? "ფორმაში დამატებულია" : "ამ ნახაზის დატოვება და ფორმაში დამატება"}</Button></> : <Button disabled={disabled || busy !== null} onClick={() => void preview(i)}>ნახაზის ნახვა</Button>}
      </li>;
    })}</ul></details>;
}
