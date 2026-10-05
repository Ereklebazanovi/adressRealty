"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Paperclip, MessageSquare, Plus, Square } from "lucide-react";
import type { StoredDraft } from "@/lib/firebase/project-drafts";
import type { AssistantConversation } from "@/lib/assistant/types";
import type { DrawingConfirmation } from "@/lib/project-draft";
import { prepareDroppedFile, readConversation, readEvents, saveConversation, unsupportedFile } from "@/lib/assistant-client";
import { money, officeError } from "@/lib/assistant-review";
import { flattenPackageImage, packageFileKey } from "@/lib/ai-import-prepare";
import { publishProject } from "@/lib/firebase/project-publish";
import { useAuth } from "./auth-provider";
import { uploadReviewedDrawing } from "./image-upload";
import { refreshSite } from "./refresh-site";
import { AssistantReview } from "./assistant-review";

/** The controller owns local history and explicit office actions. The model
 * cannot call its upload, close or confirm handlers. Every continuation waits
 * for a durable local checkpoint; a storage/network failure stops the chain. */
export function AssistantAdmin() {
  const { user } = useAuth();
  const [conversation, setConversation] = useState<AssistantConversation | null>(null);
  const current = useRef<AssistantConversation | null>(null);
  const [drafts, setDrafts] = useState<StoredDraft[]>([]), [projects, setProjects] = useState<{ slug: string; name: string }[]>([]);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [progress, setProgress] = useState("");
  const [notice, setNotice] = useState(""), [mode, setMode] = useState<"new" | "edit">("new");
  const [slug, setSlug] = useState(""), [visibility, setVisibility] = useState<"public" | "vip">("public");
  const [ceiling, setCeiling] = useState(4), [imageRole, setImageRole] = useState<"photo" | "evidence">("photo");
  const [tab, setTab] = useState<"chat" | "project">("chat"), [selected, setSelected] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0), [submitted, setSubmitted] = useState("");
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null), abort = useRef<AbortController | null>(null), bottom = useRef<HTMLDivElement>(null);
  const api = useCallback(async (body?: object, id?: string) => {
    if (!user) throw new Error("ოფისის ანგარიშით შედით.");
    const response = await fetch(`/api/admin/assistant${id ? `?id=${encodeURIComponent(id)}` : ""}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "მოთხოვნა ვერ დასრულდა.");
    return result;
  }, [user]);
  const persist = useCallback(async (value: AssistantConversation) => {
    await saveConversation(value); current.current = value; setConversation(value);
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      const result = await api(); if (!active) return;
      setDrafts(result.drafts); setCeiling(result.defaultCeiling);
      const cleanup = await api({ action: "cleanup" }); if (active && cleanup.failed.length) setNotice("ზოგი ფაილის წაშლა ვერ დასრულდა. შემდეგ გახსნაზე კვლავ შევამოწმებთ.");
      const response = await fetch("/api/admin/drafts", { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, body: JSON.stringify({ action: "apply", calls: [{ name: "list_projects", input: {} }] }) });
      if (!response.ok) return;
      const list = await response.json(); if (active) setProjects(list.results?.[0]?.projects ?? []);
    })().catch(() => { if (active) setNotice("საუბრები ვერ გაიხსნა. განაახლეთ გვერდი ან ოფისის პასუხისმგებელ პირს მიმართეთ."); });
    return () => { active = false; };
  }, [user, api]);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now(), timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    // In-app navigation cannot bypass the same warning that a tab close gets.
    const navigate = (event: MouseEvent) => { if ((event.target as Element).closest("a[href]") && !window.confirm("წაკითხვა მიმდინარეობს. გვერდიდან გასვლა შეწყვეტს მას. გახვიდეთ?")) { event.preventDefault(); event.stopPropagation(); } };
    document.addEventListener("click", navigate, true);
    return () => { clearInterval(timer); window.removeEventListener("beforeunload", warn); document.removeEventListener("click", navigate, true); };
  }, [busy]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "nearest" }); }, [conversation?.transcript.length, submitted]);
  useEffect(() => () => abort.current?.abort(), []);

  async function create() {
    setBusy(true); setNotice("");
    try {
      const result = await api({ action: "create", slug, kind: mode, visibility, ceiling });
      const value: AssistantConversation = { version: 1, ownerUid: user!.uid, id: result.stored.draft.id, stored: result.stored, ledger: result.ledger, messages: [], sources: [], originals: [], receipts: [], transcript: [], interrupted: false };
      await persist(value); setDrafts(d => [result.stored, ...d]); setSelected([]);
    } catch (error) { setNotice(officeError(error, "საუბარი ვერ გაიხსნა.")); } finally { setBusy(false); }
  }
  async function open(id: string) {
    setBusy(true); setNotice("");
    try {
      const result = await api(undefined, id), local = await readConversation(id, user!.uid);
      const value: AssistantConversation = local ? { ...local, ...result, interrupted: local.interrupted || !!result.ledger.pending } : { version: 1, id, ownerUid: user!.uid, ...result, messages: [], originals: [], receipts: [], transcript: [], interrupted: false };
      await persist(value); setCeiling(value.ledger.ceiling / 1_000_000); setSelected([]);
      if (!local && result.ledger.calls) setNotice("ამ მოწყობილობაზე პროექტის შეთავაზება ჩანს, საუბარი და ორიგინალი ფაილები წინა მოწყობილობაზეა. გასაგრძელებლად გახსენით ახალი საუბარი და თავიდან დაამატეთ ფაილები.");
      else if (value.interrupted) setNotice("წინა წაკითხვა შეწყდა. ავტომატურად აღარ გაგრძელდება. შეამოწმეთ პროექტი და ხარჯი.");
    } catch { setNotice("საუბარი ვერ გაიხსნა. პროექტის შეთავაზება ძველ გვერდზე შეგიძლიათ გადაამოწმოთ."); } finally { setBusy(false); }
  }
  async function addFiles(files: File[]) {
    if (!current.current || busy || current.current.ledger.closed) return;
    setBusy(true); setNotice("");
    let activeFile = "ფაილი";
    try {
      for (const file of files) {
        activeFile = file.name;
        const problem = unsupportedFile(file);
        if (problem) { setNotice(problem); continue; }
        let value = current.current!;
        const fileKey = packageFileKey(file);
        if (value.preparedKeys?.includes(fileKey)) continue;
        await persist({ ...value, originals: [...value.originals.filter(f => packageFileKey(f) !== fileKey), file], interrupted: true });
        const parts = await prepareDroppedFile(file, setProgress);
        let photoUrl: string | undefined;
        if (imageRole === "photo" && /^image\//.test(file.type)) {
          setProgress(`${file.name}: იტვირთება ფოტო`);
          photoUrl = (await uploadReviewedDrawing(await flattenPackageImage(file), await user!.getIdToken(), value.stored.draft.project.visibility === "vip")).url;
        }
        for (const { part, enabled } of parts) {
          setProgress(`${part.name} · გვერდი ${part.page || "ცხრილი"}`);
          const { source } = await api({ action: "stage", id: value.id, source: { ...part, ...(photoUrl ? { photoUrl } : {}) } });
          value = current.current!;
          const replaced = value.sources.filter(s => s.partId === source.partId).map(s => s.id);
          await persist({ ...value, sources: [...value.sources.filter(s => s.partId !== source.partId), source], interrupted: false });
          if (enabled) setSelected(ids => [...ids.filter(id => !replaced.includes(id)), source.id]);
        }
        await persist({ ...current.current!, preparedKeys: [...(current.current!.preparedKeys ?? []), fileKey], interrupted: false });
      }
    } catch (error) { setNotice(officeError(error, `${activeFile}: ფაილი ვერ მომზადდა. დასრულებული ნაწილები შენარჩუნებულია. სცადეთ სხვა ასლი.`)); }
    finally { setBusy(false); setProgress(""); if (input.current) input.current.value = ""; }
  }
  async function send() {
    if (!current.current || busy || !user || (!text.trim() && !selected.length)) return;
    const question = text.trim(); setText(""); setBusy(true); setNotice(""); setSubmitted(question || "არჩეული ფაილები"); setElapsed(0);
    let value = current.current, continuation = false, more = true;
    const controller = new AbortController(); abort.current = controller; setReading(true);
    try {
      await persist({ ...value, interrupted: true });
      while (more && !controller.signal.aborted) {
        const response = await fetch("/api/admin/assistant", { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ action: "turn", id: value.id, updateTime: value.stored.updateTime, history: value.messages, text: continuation ? "" : question, sourceIds: continuation ? [] : selected, continuation, nonce: crypto.randomUUID() }) });
        more = false; let checkpoint = false;
        await readEvents(response, async event => {
          if (event.type === "progress") setProgress(event.message);
          if (event.type === "message") await persist({ ...current.current!, pendingResponse: event.message, interrupted: true });
          if (event.type === "error") {
            if (event.ledger) await persist({ ...current.current!, ledger: event.ledger, interrupted: true });
            throw new Error(event.message);
          }
          if (event.type === "checkpoint") {
            checkpoint = true;
            value = { ...current.current!, stored: event.stored, ledger: event.ledger, messages: event.messages, pendingResponse: undefined, interrupted: false,
              receipts: [...current.current!.receipts, { id: crypto.randomUUID(), usage: event.usage, cost: event.cost, unknown: false }],
              transcript: [...current.current!.transcript, ...(!continuation ? [{ role: "user" as const, text: question || "არჩეული ფაილები" }] : []), ...(event.reply ? [{ role: "assistant" as const, text: event.reply }] : [])] };
            await persist(value); setSubmitted(""); more = event.continue;
          }
        });
        if (!checkpoint) throw new Error("პასუხი სრულად ვერ მივიღეთ. ავტომატურად აღარ გამეორდება. პროექტი და ხარჯი გადაამოწმეთ.");
        continuation = true;
      }
      setSelected([]);
    } catch (error) {
      setNotice(officeError(error, "წაკითხვა შეწყდა. ავტომატურად აღარ გამეორდება. ხარჯი განახლების შემდეგ შეამოწმეთ."));
      // Refresh only the durable proposal/ledger, never resume inference.
      const latest = await api(undefined, value.id).catch(() => null);
      if (latest) await persist({ ...current.current!, ...latest, interrupted: true }).catch(() => {});
    } finally { setBusy(false); setReading(false); setProgress(""); setSubmitted(""); abort.current = null; }
  }
  async function confirm() {
    if (!current.current || busy || !user) return;
    setBusy(true); setNotice("");
    try {
      const value = current.current;
      const checked = await api({ action: "prepare_confirm", id: value.id, updateTime: value.stored.updateTime });
      let result;
      if (checked.stored.draft.kind === "new") {
        await publishProject(checked.prepared.project, checked.prepared.units, checked.stored.draft.fileName, user.uid, checked.stored.draft);
        // Record successful publication locally before attempting cleanup;
        // a failed deletion must never offer a second publication attempt.
        await persist({ ...value, ledger: { ...value.ledger, closed: true } });
        result = await api({ action: "complete", id: value.id });
      } else result = await api({ action: "confirm_edit", id: value.id, updateTime: value.stored.updateTime });
      await persist({ ...current.current!, ledger: { ...current.current!.ledger, closed: true }, sources: current.current!.sources.filter(s => !result.removed.includes(s.id)) });
      const refreshed = await refreshSite(user);
      setNotice(result.failed.length ? "პროექტი დადასტურებულია. ზოგი წაკითხვის ასლის წაშლა ჯერ ვერ დასრულდა; შემდეგ გახსნაზე კვლავ შევამოწმებთ." : refreshed === "delayed" ? "პროექტი დადასტურებულია. საიტზე განახლება ცოტა მოგვიანებით გამოჩნდება." : "პროექტი საიტზე განახლდა.");
    } catch (error) { setNotice(officeError(error, "დადასტურება ვერ დასრულდა. თავიდან გადაამოწმეთ.")); } finally { setBusy(false); }
  }
  async function close() {
    if (!current.current || busy) return;
    setBusy(true);
    try {
      const value = current.current, result = await api({ action: "close", id: value.id });
      await persist({ ...value, ledger: { ...value.ledger, closed: true }, sources: value.sources.filter(s => !result.removed.includes(s.id)) });
      setNotice(result.failed.length ? "საუბარი დახურულია. ზოგი ასლის წაშლა ჯერ ვერ დასრულდა; შემდეგ გახსნაზე კვლავ შევამოწმებთ." : "საუბარი დახურულია. წაკითხვის ასლები წაშლილია.");
    } catch { setNotice("საუბრის დახურვა ვერ დასრულდა. განაახლეთ ხარჯი და კვლავ შეამოწმეთ."); } finally { setBusy(false); }
  }
  async function drawing(flag: DrawingConfirmation) {
    if (!current.current || busy) return; setBusy(true);
    try { const value = current.current, result = await api({ action: "drawing", id: value.id, updateTime: value.stored.updateTime, drawing: { image: flag.image, block: flag.block, numbers: flag.proposedNumbers, printedLabel: flag.printedLabel } }); await persist({ ...value, stored: result.stored }); }
    catch { setNotice("ნახაზის შეთავაზება შეიცვალა. განაახლეთ და თავიდან შეამოწმეთ."); } finally { setBusy(false); }
  }
  async function limit() {
    if (!current.current || busy) return;
    try { const { ledger } = await api({ action: "limit", id: current.current.id, ceiling }); await persist({ ...current.current, ledger }); }
    catch { setNotice("ხარჯის ზღვარი ვერ შეიცვალა."); }
  }
  const closed = conversation?.ledger.closed ?? false, pending = !!conversation?.ledger.pending;
  return <div className="flex min-h-[650px] flex-col">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><MessageSquare className="size-5 text-brand-600"/><div><h1 className="text-xl font-semibold">ასისტენტი</h1><p className="mt-1 text-xs text-petrol/70">ფაილებიდან პროექტამდე, ოფისის დადასტურებით</p></div></div><div className="flex items-center gap-2"><select aria-label="წინა საუბრები" disabled={busy} value={conversation?.id ?? ""} onChange={e => void open(e.target.value)} className="max-w-48 rounded-lg border border-rule bg-surface px-3 py-2 text-xs"><option value="">წინა საუბრები</option>{drafts.map(d => <option key={d.draft.id} value={d.draft.id}>{d.draft.project.name || d.draft.slug}</option>)}</select><button type="button" disabled={busy} onClick={() => { current.current = null; setConversation(null); setSelected([]); setNotice(""); }} className="flex items-center gap-1 rounded-lg border border-rule bg-surface px-3 py-2 text-xs"><Plus className="size-3.5"/> ახალი</button></div></header>
    {notice && <p role="status" className="mb-4 rounded-lg border border-rule bg-surface p-3 text-sm leading-relaxed text-petrol/90">{notice}</p>}
    {!conversation ? <div className="mx-auto my-10 w-full max-w-xl rounded-xl border border-rule bg-surface p-6"><h2 className="mb-5 font-semibold">რით დავიწყოთ?</h2><div className="mb-5 flex gap-3">{(["new", "edit"] as const).map(m => <button type="button" key={m} onClick={() => { setMode(m); setSlug(""); }} className={`rounded-lg border px-4 py-2 text-sm ${mode === m ? "border-brand-600 text-brand-600" : "border-rule text-petrol/80"}`}>{m === "new" ? "ახალი პროექტი" : "პროექტის ცვლილება"}</button>)}</div><label className="mb-4 block text-sm">{mode === "new" ? "ბმულის ბოლო ნაწილი (ლათინური ასოებით)" : "პროექტი"}{mode === "new" ? <input aria-label="ბმულის ბოლო ნაწილი" value={slug} onChange={e => setSlug(e.target.value)} placeholder="cinema-city" className="mt-2 w-full rounded-lg border border-rule bg-surface px-3 py-2"/> : <select aria-label="პროექტი" value={slug} onChange={e => setSlug(e.target.value)} className="mt-2 w-full rounded-lg border border-rule bg-surface px-3 py-2"><option value="">აირჩიეთ პროექტი</option>{projects.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select>}</label>{mode === "new" && <label className="mb-4 block text-sm">ვისთვის გამოჩნდება<select aria-label="პროექტის წვდომა" value={visibility} onChange={e => setVisibility(e.target.value as "public" | "vip")} className="mt-2 w-full rounded-lg border border-rule bg-surface px-3 py-2"><option value="public">საჯარო</option><option value="vip">VIP</option></select></label>}<label className="block text-sm">საუბრის ხარჯის ზღვარი ($)<input aria-label="ხარჯის ზღვარი" type="number" min="1" max="100" step="0.5" value={ceiling} onChange={e => setCeiling(Number(e.target.value))} className="ml-3 w-24 rounded-lg border border-rule px-3 py-2"/></label><button type="button" onClick={() => void create()} disabled={busy || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)} className="mt-6 w-full rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-on-brand disabled:opacity-50">საუბრის დაწყება</button></div> : <>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-petrol/90"><span className="font-semibold tabular-nums">დახარჯულია {money(conversation.ledger.spent)} / {money(conversation.ledger.ceiling)}</span>{conversation.ledger.reserved > 0 && <span>დაზუსტებამდე დაკავებულია {money(conversation.ledger.reserved)}</span>}<label className="ml-auto flex items-center gap-2">ზღვარი $<input aria-label="საუბრის ზღვარი" type="number" min="1" max="100" step="0.5" value={ceiling} onChange={e => setCeiling(Number(e.target.value))} disabled={busy || closed} className="w-20 rounded border border-rule bg-surface p-1.5"/></label><button type="button" onClick={() => void limit()} disabled={busy || closed} className="rounded border border-rule px-2 py-1.5">შეცვლა</button><button type="button" onClick={() => void close()} disabled={busy || closed} className="rounded border border-rule px-2 py-1.5">საუბრის დახურვა</button></div>
      {pending && !busy && <button type="button" className="mb-3 rounded border border-rule p-3 text-left text-xs" onClick={() => void api({ action: "abandon", id: conversation.id }).then(result => persist({ ...current.current!, ledger: result.ledger, interrupted: true })).catch(() => setNotice("წაკითხვა ჯერ შეიძლება მიმდინარეობდეს. ხუთი წუთის შემდეგ გადაამოწმეთ."))}>წინა წაკითხვის შეწყვეტის დადასტურება (ხარჯის ზღვარი დაკავებული დარჩება)</button>}
      {busy && <div role="status" className="mb-3 flex items-center gap-3 rounded-lg bg-surface-2 p-3 text-xs"><span className="h-2 w-2 animate-pulse rounded-full bg-brand-600"/><span className="flex-1">{progress || "მზადდება"} · {elapsed} წმ</span>{reading && <button type="button" onClick={() => abort.current?.abort()} className="flex items-center gap-1"><Square className="size-3"/> შეჩერება</button>}</div>}
      <div className="mb-3 grid grid-cols-2 gap-2 lg:hidden"><button type="button" onClick={() => setTab("chat")} className={`rounded-lg border p-2 text-sm ${tab === "chat" ? "border-brand-600 text-brand-600" : "border-rule"}`}>ჩატი</button><button type="button" onClick={() => setTab("project")} className={`rounded-lg border p-2 text-sm ${tab === "project" ? "border-brand-600 text-brand-600" : "border-rule"}`}>პროექტი · {conversation.stored.draft.questions.filter(q => q.answer === null).length}</button></div>
      <div className="grid h-[calc(100dvh-215px)] min-h-[520px] overflow-hidden rounded-xl border border-rule lg:grid-cols-[55%_45%]">
        <section aria-label="ჩატი" className={`min-h-0 flex-col bg-surface-2 lg:flex lg:border-r lg:border-rule ${tab === "chat" ? "flex" : "hidden"}`} onDragOver={e => { e.preventDefault(); }} onDrop={e => { e.preventDefault(); void addFiles(Array.from(e.dataTransfer.files)); }}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-6">
            {!conversation.transcript.length && <div className="mx-auto my-8 max-w-sm text-center"><MessageSquare className="mx-auto mb-4 size-7 text-brand-600"/><h2 className="font-semibold">მომწერეთ პროექტის შესახებ</h2><p className="mt-3 text-sm leading-relaxed text-petrol/80">ჩააგდეთ დეველოპერის ფაილები ან დაწერეთ რა უნდა შეიცვალოს. რასაც ვერ გადავწყვეტ, თქვენ გკითხავთ.</p></div>}
            {conversation.transcript.map((m, i) => <div key={i} className={`max-w-[92%] rounded-xl p-4 text-sm leading-relaxed ${m.role === "user" ? "ml-auto border border-rule bg-surface text-petrol/90" : "text-petrol"}`}><p className="mb-2 text-[11px] font-semibold text-petrol/70">{m.role === "user" ? "თქვენ" : "ასისტენტი"}</p><p className="whitespace-pre-wrap break-words">{m.text}</p></div>)}
            {submitted && <p className="ml-auto max-w-[92%] rounded-xl border border-rule bg-surface p-4 text-sm">{submitted}</p>}<div ref={bottom}/>
          </div>
          <div className="border-t border-rule bg-surface p-4">
            {!busy && conversation.originals.filter(f => !conversation.preparedKeys?.includes(packageFileKey(f))).map(f => <p key={packageFileKey(f)} className="mb-2 text-xs text-danger">{f.name}: მომზადება არ დასრულდა. ფაილი ხელახლა დაამატეთ.</p>)}
            {!!conversation.sources.length && <div className="mb-3 max-h-32 space-y-2 overflow-auto">{conversation.sources.map(s => <label key={s.id} className="flex items-center gap-2 text-xs text-petrol/80"><input type="checkbox" checked={selected.includes(s.id)} disabled={busy || closed} onChange={e => setSelected(ids => e.target.checked ? [...ids, s.id] : ids.filter(id => id !== s.id))}/><span className="truncate">{s.name}{s.page > 0 ? ` · გვ. ${s.page}` : " · ცხრილი"}</span><span className="ml-auto text-petrol/70">მზადაა</span></label>)}</div>}
            <textarea aria-label="შეტყობინება" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} disabled={busy || closed || pending} placeholder="დაწერეთ ქართულად..." rows={3} className="w-full resize-none rounded-lg border border-rule bg-surface p-3 text-sm outline-none focus:border-brand-600 disabled:opacity-50"/>
            <div className="mt-2 flex flex-wrap items-center gap-2"><input ref={input} type="file" multiple accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm" className="hidden" onChange={e => void addFiles(Array.from(e.target.files ?? []))}/><button type="button" aria-label="ფაილების დამატება" onClick={() => input.current?.click()} disabled={busy || closed} className="rounded-lg border border-rule p-2"><Paperclip className="size-4"/></button><select aria-label="სურათის დანიშნულება" value={imageRole} onChange={e => setImageRole(e.target.value as "photo" | "evidence")} disabled={busy || closed} className="min-w-0 rounded-lg border border-rule bg-surface p-2 text-xs"><option value="photo">სურათები პროექტისთვის</option><option value="evidence">ეკრანის სურათი, მხოლოდ წასაკითხად</option></select><button type="button" aria-label="გაგზავნა" onClick={() => void send()} disabled={busy || closed || pending || (!text.trim() && !selected.length)} className="ml-auto rounded-lg bg-brand-600 p-2.5 text-on-brand disabled:opacity-50"><ArrowUp className="size-4"/></button></div>
            <p className="mt-3 text-[11px] leading-relaxed text-petrol/70">ფაილები წაკითხვის სერვისში ინახება მხოლოდ მაშინ, როცა საუბარი ღიაა.</p><p className="mt-1 text-[11px] text-petrol/70">გაგზავნა იწყებს ფასიან წაკითხვას თქვენი მითითებული ზღვრის ფარგლებში.</p>
          </div>
        </section>
        <div className={`min-h-0 lg:block ${tab === "project" ? "block" : "hidden"}`}><AssistantReview draft={conversation.stored.draft} busy={busy || pending} closed={closed} onConfirm={() => void confirm()} onDrawing={flag => void drawing(flag)}/></div>
      </div>
    </>}
  </div>;
}
