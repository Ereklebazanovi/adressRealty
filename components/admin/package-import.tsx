"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AvailabilityUnit } from "@/lib/availability";
import { packageReviewInput } from "@/lib/ai-import-review";
import { emptyExtraction, emptyUsage, factDisplay, factLabel, proposedFacts, reconcileExtractions, resolveAiBoard, sourceText, type AiDrawing, type AiExtraction } from "@/lib/ai-import";
import { AI_PACKAGE_CAP_USD, planPackageRuns } from "@/lib/ai-import-plan";
import { partLabel, retryPackagePart, runApprovedPackage, type ImportTransport, type PartOutcome, type PackageEstimate, type QuoteResult, type ReadResult } from "@/lib/ai-import-flow";
import { dollars, elapsedLabel, fileReadProgress, importStatus, keepPartOutcome, recoverPartOutcomes, type ImportPhase } from "@/lib/ai-import-progress";
import { archiveImportSession, listImportHistory, readImportSession, saveImportPackage, saveImportWork, type ImportHistory, type SavedImportWork } from "@/lib/ai-import-storage";
import { addedPackageFiles, appendPackage, packageFileKey, removePackageFile, flattenPackageImage, freeWorkbook, renderPackagePage, selectedParts, type PreparedPackage } from "@/lib/ai-import-prepare";
import { proposeWorkbook } from "@/lib/availability-import";
import type { LayoutImage } from "@/lib/data";
import { layoutMatchFor } from "@/lib/layout-images";
import { type ProjectDoc } from "@/lib/projects";
import { AvailabilityImport, type ReviewInput } from "./availability-import";
import { useAuth } from "./auth-provider";
import { uploadReviewedDrawing } from "./image-upload";
import { Button, Callout } from "./ui";

/** Reading, spending approval and human review are separate states. Each paid
 * receipt is retained before the next call. Only the ordinary acknowledged
 * review can invoke onApply; a read never writes a project or board.
 */
type Result = { extraction: AiExtraction; input: ReviewInput };
const control = "min-h-11 rounded-md border border-rule bg-surface px-3 py-2 text-sm text-petrol";
const freshWork = ():SavedImportWork=>({version:1,reads:{},paid:0,unknown:0,approved:0,final:null});

export function PackageImport({ current, onApply, onFacts, onDrawing, vip, disabled = false, applyLabel, keepAbsentBlocks = false, sessionKey = "draft", onBusyChange }: {
  current: readonly AvailabilityUnit[];
  onApply: (units: AvailabilityUnit[], fileName: string, basis: AvailabilityUnit[]) => Promise<void>;
  onFacts?: (facts: Partial<ProjectDoc>, fields: string[]) => void;
  onDrawing?: (drawing: LayoutImage) => void;
  vip: boolean; disabled?: boolean; applyLabel?: string; keepAbsentBlocks?: boolean;
  sessionKey?: string; onBusyChange?: (busy:boolean)=>void;
}) {
  const { user } = useAuth();
  const [pkg, setPkg] = useState<PreparedPackage | null>(null), [result, setResult] = useState<Result | null>(null);
  const [estimate, setEstimate] = useState<PackageEstimate | null>(null), [retryQuotes,setRetryQuotes]=useState<Record<string,QuoteResult>>({});
  const [busy, setBusy] = useState(false), [phase,setPhase]=useState<ImportPhase>("ready"), [progress, setProgress] = useState(""), [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({}), [reads,setReads]=useState<Record<string,PartOutcome>>({});
  const [paid, setPaid] = useState(0), [unknown, setUnknown] = useState(0),[approved,setApproved]=useState(0),[liveCost,setLiveCost]=useState(0);
  const [elapsed,setElapsed]=useState(0),[notice,setNotice]=useState(""),[loadedKey,setLoadedKey]=useState(""),[revision,setRevision]=useState(0);
  const [history,setHistory]=useState<ImportHistory[]>([]);
  const [factSelection, setFactSelection] = useState<Record<string, number>>({});
  const [previewUnits, setPreviewUnits] = useState<AvailabilityUnit[]>([]), [workbookQuestions, setWorkbookQuestions] = useState(0);
  const [fileCounts,setFileCounts]=useState<Record<string,number>>({});
  const preview = useCallback((units: AvailabilityUnit[], questions: number, files:Record<string,number>) => { setPreviewUnits(units); setWorkbookQuestions(questions);setFileCounts(files); },[]);
  const basis = useRef<AvailabilityUnit[]>([]), abort = useRef<AbortController | null>(null), preparing = useRef(false), approvedParts=useRef<ReturnType<typeof selectedParts>>([]);
  const work=useRef<SavedImportWork>(freshWork()),reviewArea=useRef<HTMLDivElement>(null),started=useRef(0);
  const storageKey=user ? `${user.uid}:${sessionKey}` : "";
  const loaded=!!storageKey && loadedKey===storageKey;
  const parts=useMemo(()=>pkg ? selectedParts(pkg) : [],[pkg]);
  const failed=parts.filter(p=>reads[p.id]?.status==="failed"),unread=parts.filter(p=>reads[p.id]?.status!=="done");
  const locked = disabled || busy || !loaded;
  const resolved = useMemo(() => result ? resolveAiBoard(result.extraction, answers) : null, [result, answers]);
  const parsedFacts = useMemo(() => {
    const issues = result ? [...result.extraction.issues] : [];
    const chosen = result?.extraction.facts.filter((f, i) => factSelection[f.field] === i) ?? [];
    return { facts: proposedFacts(chosen, issues), issues };
  }, [result, factSelection]);

  function showReview(p:PreparedPackage,final=work.current.final) {
    const selected=selectedParts(p),extractions=selected.flatMap(part=>{
      const receipt=work.current.reads[part.id];if(!receipt?.extraction)return [];
      // A failed validation can contain strictly validated rows. Its rejected
      // rows stay absent and named; they cannot block review of paid good rows.
      return [{...receipt.extraction,issues:receipt.status==="failed" ? [] : receipt.extraction.issues}];
    });
    const combined=reconcileExtractions(extractions,final??emptyExtraction());
    const missing=selected.filter(part=>work.current.reads[part.id]?.status!=="done").map(part=>`არ წაკითხულა: ${partLabel(part)}.`);
    combined.missing=[...new Set([...combined.missing,...missing,...selected.flatMap(part=>work.current.reads[part.id]?.status==="failed" ? [`${partLabel(part)}: ${work.current.reads[part.id].error??"სრულად ვერ წავიკითხეთ."}`] : [])])];
    setResult(extractions.length || p.workbooks.length ? {extraction:combined,input:packageReviewInput(p,combined,basis.current)} : null);
    setRevision(r=>r+1);setPhase(extractions.length || Object.keys(work.current.reads).length ? "review" : "ready");
  }
  useEffect(()=>{
    let alive=true;
    if(!storageKey)return;
    void readImportSession(storageKey).then(async saved=>{
      if(!alive)return;
      if(saved.pack){
        basis.current=saved.pack.basis;
        const prior=saved.work??freshWork(),recovered=recoverPartOutcomes(prior.reads);
        const addedUnknown=Object.values(recovered).reduce((n,r)=>n+r.unknown,0)-Object.values(prior.reads).reduce((n,r)=>n+r.unknown,0);
        work.current={...prior,reads:recovered,unknown:prior.unknown+addedUnknown,files:{...prior.files,...Object.fromEntries(saved.pack.pkg.files.map(f=>[packageFileKey(f.original),{id:f.id,name:f.name}]))}};
        setPkg(saved.pack.pkg);setReads(recovered);setPaid(work.current.paid);setUnknown(work.current.unknown);setApproved(prior.approved);
        if(saved.pack.pkg.files.length){showReview(saved.pack.pkg);setNotice("წაკითხული შედეგები ამ ბრაუზერში შენარჩუნებულია. უკვე წაკითხულ გვერდებში ხელახლა არ გადაიხდით.");}
        await saveImportWork(storageKey,work.current);
      }
      const past=await listImportHistory(storageKey);if(alive)setHistory(past);
    }).catch(e=>{if(alive)setNotice(e instanceof Error ? e.message : "წინა წაკითხულის გახსნა ვერ მოხერხდა.");}).finally(()=>{if(alive)setLoadedKey(storageKey);});
    return ()=>{alive=false;};
    // One restoration per broker/project. Form edits must not restart a read.
  },[storageKey]);
  useEffect(()=>{onBusyChange?.(busy);return ()=>onBusyChange?.(false);},[busy,onBusyChange]);
  useEffect(()=>{
    if(!busy)return;
    const timer=setInterval(()=>setElapsed(Date.now()-started.current),1000);
    const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    const blockLink=(event:MouseEvent)=>{const link=(event.target as Element)?.closest?.("a[href]");if(link && link.getAttribute("target")!=="_blank"){event.preventDefault();event.stopPropagation();setNotice("დაელოდეთ წაკითხვის დასრულებას. უკვე მიღებული შედეგები შენარჩუნებულია.");}};
    // A same-URL history entry catches browser Back before the router can
    // unmount a paid reader. Keep Next's own state when creating the entry.
    const marker=crypto.randomUUID();let leaving=false;
    window.history.pushState({...window.history.state,adressReading:marker},"",window.location.href);
    const back=()=>{
      if(leaving || window.history.state?.adressReading===marker)return;
      if(window.confirm("წაკითხვა ჯერ მიმდინარეობს. გვერდის დატოვება მას შეაწყვეტინებს; მიღებული შედეგები დარჩება. გსურთ გასვლა?")){leaving=true;abort.current?.abort();window.history.back();}
      else window.history.forward();
    };
    window.addEventListener("beforeunload",leave);document.addEventListener("click",blockLink,true);
    window.addEventListener("popstate",back);
    return ()=>{clearInterval(timer);window.removeEventListener("beforeunload",leave);document.removeEventListener("click",blockLink,true);window.removeEventListener("popstate",back);if(!leaving && window.history.state?.adressReading===marker)window.history.back();};
  },[busy]);
  useEffect(()=>()=>abort.current?.abort(),[]);

  function start(next:ImportPhase) {started.current=Date.now();setElapsed(0);setPhase(next);setBusy(true);setError("");setLiveCost(0);abort.current=new AbortController();}
  function changeCost(total:number,uncertain:number) {work.current={...work.current,paid:total,unknown:uncertain};setPaid(total);setUnknown(uncertain);setLiveCost(0);}
  async function persist() {if(storageKey)await saveImportWork(storageKey,work.current);}
  async function startAnother(savedKey?:string) {
    if(busy || !loaded)return;
    start("preparing");
    try {
      if(pkg?.files.length)setHistory(await archiveImportSession(storageKey,{version:1,pkg,basis:basis.current},work.current));
      const saved=savedKey ? await readImportSession(savedKey) : {};
      work.current=saved.work??freshWork();basis.current=saved.pack?.basis??[...current];
      setReads(work.current.reads);setPaid(work.current.paid);setUnknown(work.current.unknown);setApproved(work.current.approved);setElapsed(0);
      setEstimate(null);setRetryQuotes({});setAnswers({});setFactSelection({});setPreviewUnits([]);setWorkbookQuestions(0);setNotice("წინა წაკითხული ქვემოთ შეგიძლიათ ისევ გახსნათ.");
      const next=saved.pack?.pkg??null;setPkg(next);setResult(null);if(next)showReview(next);else setPhase("ready");
      await saveImportPackage(storageKey,{version:1,pkg:next??{files:[],parts:[],workbooks:[]},basis:basis.current},work.current);
    }catch(e){setError(e instanceof Error ? e.message : "წინა ფაილების შენარჩუნება ვერ მოხერხდა.");}
    finally{setBusy(false);setProgress("");abort.current=null;}
  }
  async function checkpoint(outcome:PartOutcome) {
    work.current={...work.current,reads:{...work.current.reads,[outcome.id]:keepPartOutcome(work.current.reads[outcome.id],outcome)}};
    setReads(work.current.reads);setLiveCost(0);await persist();
  }
  async function releaseUnstarted() {
    // A failed checkpoint can stop before the SDK starts. Do not leave that
    // page marked "reading" after the operation has already returned.
    if(!Object.values(work.current.reads).some(r=>r.status==="reading"))return;
    work.current={...work.current,reads:Object.fromEntries(Object.entries(work.current.reads).map(([id,r])=>[id,r.status==="reading" ? {...r,status:r.extraction ? "failed" as const : "waiting" as const} : r]))};
    setReads(work.current.reads);await persist().catch(e=>setNotice(e.message));
  }
  async function replacePackage(next:PreparedPackage|null) {
    setPkg(next);work.current={...work.current,final:null,files:{...work.current.files,...Object.fromEntries((next?.files??[]).map(f=>[packageFileKey(f.original),{id:f.id,name:f.name}]))}};setEstimate(null);setRetryQuotes({});setAnswers({});setFactSelection({});setPreviewUnits([]);setWorkbookQuestions(0);basis.current=[...current];
    if(next)showReview(next);else{setResult(null);setPhase("ready");}
    if(storageKey)await saveImportPackage(storageKey,{version:1,pkg:next??{files:[],parts:[],workbooks:[]},basis:basis.current},work.current);
  }
  async function applyBoard(units:AvailabilityUnit[],name:string,captured:AvailabilityUnit[]) {
    await onApply(units,name,captured);
    // A partial review may be applied before a failed page is retried. That
    // later review must compare with this accepted board, not its old basis.
    basis.current=[...units];
    if(pkg && storageKey)await saveImportPackage(storageKey,{version:1,pkg,basis:basis.current},work.current).catch(e=>setNotice(e.message));
  }
  const changePackage=(next:PreparedPackage|null)=>{void replacePackage(next).catch(e=>setNotice(e instanceof Error ? e.message : "წაკითხულის შენარჩუნება ვერ მოხერხდა."));};
  async function request(body:Record<string,unknown>, streaming = false): Promise<QuoteResult | PackageEstimate | { ticket: string; ceiling: number } | ReadResult> {
    if (!user) throw new Error("შედით ოფისის ანგარიშით.");
    if(streaming)setLiveCost(0);
    const response = await fetch("/api/admin/ai-import", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify(body), signal: abort.current?.signal });
    if (!response.ok || !streaming) {
      const value = await response.json();
      if (!response.ok || value.error) {
        if(streaming)return {error:value.error||"წაკითხვა ვერ დაიწყო.",cost:0,usage:emptyUsage(),run:String(body.run)};
        throw new Error(value.error || "წაკითხვა ვერ დაიწყო.");
      }
      return value;
    }
    const reader = response.body?.getReader();if (!reader) throw new Error("წაკითხვის პასუხი ვერ მივიღეთ.");
    const decoder = new TextDecoder(); let buffer = "", final: ReadResult | undefined;
    const eventLine=(line:string)=>{if(!line)return;const event=JSON.parse(line);if(event.type==="result")final=event;else if(event.type==="progress" && typeof event.cost==="number")setLiveCost(event.cost);};
    for (;;) {const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()!;for(const line of lines)eventLine(line);}
    eventLine(buffer+decoder.decode());
    if (!final) throw new Error("კავშირი შეწყდა. ზუსტი ხარჯი ვერ მივიღეთ; წაკითხვას ავტომატურად არ გავიმეორებთ.");return final;
  }
  const transport:ImportTransport={read:async b=>await request(b,true) as ReadResult,quote:async b=>await request(b) as QuoteResult,begin:async b=>await request(b) as {ticket:string;ceiling:number}};
  async function choose(files: File[]) {
    if (preparing.current || !addedPackageFiles(pkg, files).length) return;
    preparing.current = true;start("preparing");
    try {await replacePackage(await appendPackage(pkg, files, setProgress,work.current.files));}
    catch (e) { setError(e instanceof Error ? e.message : "ფაილები ვერ მომზადდა."); }
    finally { preparing.current = false; setBusy(false);setProgress("");abort.current=null; }
  }
  async function estimatePackage() {
    if (!pkg) return;
    const free = freeWorkbook(pkg);
    if (free) {
      work.current={...work.current,reads:{...work.current.reads,...Object.fromEntries(parts.map(p=>[p.id,{id:p.id,status:"done" as const,reserve:0,paid:0,unknown:0,extraction:emptyExtraction()}]))}};setReads(work.current.reads);
      showReview(pkg);setNotice("ცხრილი დამატებითი ხარჯის გარეშე წავიკითხეთ.");await persist().catch(e=>setNotice(e.message));return;
    }
    const pending=parts.filter(p=>!reads[p.id] || reads[p.id].status==="waiting");
    if(!pending.length){showReview(pkg);return;}
    start("estimating");
    try {
      const quotes:QuoteResult[]=[];
      for(const [i,part] of pending.entries()){setProgress(`${i+1} / ${pending.length}: ${partLabel(part)}`);quotes.push(await transport.quote({action:"quote",part}));}
      const previous=parts.flatMap(p=>reads[p.id]?.extraction ? [reads[p.id].extraction!] : []),files=pkg.files.filter(f=>f.enabled).map(f=>({id:f.id,name:f.name}));
      const prior=previous.length ? await transport.quote({action:"quote",kind:"reconcile",files,extractions:previous}) : undefined;
      const math=planPackageRuns(quotes,prior?.input??0);
      if(paid+unknown+math.ceiling>AI_PACKAGE_CAP_USD*1e6)throw new Error("პაკეტის მაქსიმალური ხარჯი $10.00-ს აღემატება. მოხსენით არასაჭირო გვერდები და თავიდან შეაფასეთ.");
      const plan=await request({action:"plan",quotes:quotes.map(q=>q.ticket),...(prior?{previous:prior.ticket}:{})}) as PackageEstimate;
      approvedParts.current=pending;setEstimate({...plan,quotes});setApproved(paid+unknown+plan.ceiling);work.current={...work.current,approved:paid+unknown+plan.ceiling};await persist();
    } catch(e){setError(e instanceof Error ? e.message : "ფასი ვერ შევაფასეთ.");}
    finally{setBusy(false);setProgress("");abort.current=null;setPhase(result ? "review" : "ready");}
  }
  async function readPackage() {
    if (!pkg || !estimate) return;
    start("reading");const base=work.current.paid,baseUnknown=work.current.unknown;
    try {
      const files=pkg.files.filter(f=>f.enabled).map(f=>({id:f.id,name:f.name}));
      const previous=parts.flatMap(p=>reads[p.id]?.extraction ? [reads[p.id].extraction!] : []);
      const read=await runApprovedPackage(estimate,approvedParts.current,files,transport,(step,steps,part)=>{setPhase(part?"reading":"comparing");setProgress(`ნაბიჯი ${step} / ${steps}: ${part ? partLabel(part) : "ყველა ფაილის შედარება"}`);},(spent,uncertain)=>changeCost(base+spent,baseUnknown+uncertain),checkpoint,previous);
      work.current={...work.current,final:read.final};if(read.comparisonError)setError(`${read.comparisonError} წაკითხული გვერდები შენარჩუნებულია.`);
      showReview(pkg);await persist();
    }catch(e){setError(e instanceof Error ? e.message : "წაკითხვა შეწყდა. წინა შედეგები შენარჩუნებულია.");showReview(pkg);}
    finally{await releaseUnstarted();setBusy(false);setProgress("");setLiveCost(0);setEstimate(null);abort.current=null;setPhase("review");}
  }
  async function quoteRetry(id:string) {
    const part=parts.find(p=>p.id===id);if(!part || reads[id]?.status==="done")return;
    start("estimating");setProgress(partLabel(part));
    try {const quote=await transport.quote({action:"quote",part});if(quote.reserve>3e6 || paid+unknown+quote.reserve>AI_PACKAGE_CAP_USD*1e6)throw new Error("ამ გვერდის წაკითხვა დარჩენილ თანხაში ვერ ეტევა. წაკითხული შედეგები შეგიძლიათ შეამოწმოთ.");setRetryQuotes(old=>({...old,[id]:quote}));}
    catch(e){setError(e instanceof Error ? e.message : "ფასი ვერ შევაფასეთ.");}
    finally{setBusy(false);setProgress("");abort.current=null;setPhase("review");}
  }
  async function readRetry(id:string) {
    const part=parts.find(p=>p.id===id),quote=retryQuotes[id];if(!pkg || !part || !quote || reads[id]?.status==="done")return;
    start("reading");setProgress(`ნაბიჯი 1 / 1: ${partLabel(part)}`);
    const base=work.current.paid,baseUnknown=work.current.unknown;work.current={...work.current,approved:base+baseUnknown+quote.reserve,final:null};setApproved(work.current.approved);
    try {await retryPackagePart(part,quote,transport,async outcome=>{if(outcome.status!=="reading")changeCost(base+outcome.paid,baseUnknown+outcome.unknown);await checkpoint(outcome);});showReview(pkg);}
    catch(e){setError(e instanceof Error ? e.message : "ეს გვერდი ვერ წავიკითხეთ. წინა შედეგები შენარჩუნებულია.");showReview(pkg);}
    finally{await releaseUnstarted();setRetryQuotes(old=>{const next={...old};delete next[id];return next;});setBusy(false);setProgress("");setLiveCost(0);abort.current=null;setPhase("review");}
  }
  const questions=(resolved?.questions.length??0)+workbookQuestions;
  return <div className="space-y-4">
    <section role="status" aria-live="polite" className={`${busy ? "sticky top-2 z-10 " : ""}space-y-2 rounded-lg border border-brand-600/40 bg-surface p-4 text-petrol`}>
      <p className="font-semibold">{loaded ? importStatus(phase,failed.length,!!result) : "წინა წაკითხული მოწმდება, დაელოდეთ."}</p>
      {progress && <p className="break-words text-sm">{progress}</p>}
      {(busy || approved>0 || paid>0) && <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm"><span>გასულია {elapsedLabel(elapsed)}</span><span>მაქსიმუმ {dollars(approved,true)} · ხარჯი {dollars(paid+liveCost)}</span></p>}
      {unknown>0 && <p className="text-sm">ზუსტი ხარჯი ვერ მივიღეთ: დამატებით მაქსიმუმ {dollars(unknown,true)}.</p>}
      {approved>0 && <p className="text-xs text-petrol/80">პირველი თანხა მაქსიმუმია; ნამდვილი ხარჯი ჩვეულებრივ ნაკლებია.</p>}
      {busy && <p className="text-xs text-petrol/80">წაკითხვის დასრულებამდე სხვა ნაბიჯზე გადასვლა შეჩერებულია. გვერდის დახურვა წაკითხვას შეაწყვეტინებს; მიღებული შედეგები შენარჩუნებულია.</p>}
      {result && !busy && <><p className="text-sm">ნაპოვნია {resolved?.board.units.length || previewUnits.length} ბინა · პასუხგასაცემია {questions} კითხვა · მოსათხოვია {result.extraction.missing.length} საკითხი · ხარჯი {dollars(paid)}.</p><ul className="text-sm text-petrol/80">{pkg?.files.filter(f=>f.enabled).map(f=>{const count=fileReadProgress(parts.filter(p=>p.fileId===f.id),reads).found;return <li key={f.id}>{f.name}: {count || pkg.workbooks.filter(w=>w.fileId===f.id).reduce((n,w)=>n+proposeWorkbook(w.sheets,w.choices).units.length,0)} ბინა</li>;})}</ul><Button className="max-w-full whitespace-normal" variant="primary" onClick={()=>reviewArea.current?.scrollIntoView({behavior:"smooth",block:"start"})}>{questions ? "კითხვებზე პასუხი" : "ბინებისა და მონაცემების შემოწმება"}</Button></>}
    </section>
    {error && <Callout tone="danger">{error}</Callout>}
    {notice && <Callout>{notice}</Callout>}
    {pkg?.files.length ? <Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>void startAnother()}>ახალი ფაილების დაწყება (წაკითხული დარჩება)</Button> : null}
    {history.length>0 && <details className="rounded-lg border border-rule p-3"><summary className="cursor-pointer text-sm text-petrol">წინა წაკითხული ფაილები ({history.length})</summary><ul className="mt-2 space-y-2">{history.map(h=><li key={h.key} className="space-y-1 text-sm text-petrol"><p className="break-all">{h.name} · {dollars(h.paid)}</p><Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>void startAnother(h.key)}>წაკითხული შედეგების გახსნა</Button></li>)}</ul></details>}
    <p className="text-sm leading-relaxed text-petrol/80">დაამატეთ დეველოპერის Excel, CSV, PDF და სურათები. ფაილების დამატება რამდენჯერმე შეგიძლიათ; უკვე არჩეული ფაილები და წაკითხული შედეგები დარჩება. საიტზე მონაცემებს მხოლოდ თქვენი შემოწმება და დადასტურება ცვლის.</p>
    <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!locked)void choose(Array.from(e.dataTransfer.files));}} className="rounded-lg border border-dashed border-rule bg-surface p-4"><label className="flex min-h-11 w-fit cursor-pointer items-center rounded-md bg-brand-600 px-4 py-2 text-sm text-on-brand">ფაილების დამატება ან აქ ჩამოგდება<input aria-label="დეველოპერის ფაილები" type="file" multiple accept=".xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp" disabled={locked} className="sr-only" onChange={e=>{void choose(Array.from(e.target.files??[]));e.target.value="";}}/></label></div>
    {pkg && <>
      <ul className="space-y-2 text-sm text-petrol">{pkg.files.map(f=>{
        const selected=parts.filter(p=>p.fileId===f.id),summary=fileReadProgress(selected,reads),found=summary.found || fileCounts[f.name] || 0;
        return <li key={f.id} className="space-y-2 rounded-md border border-rule p-3">
          <label className="flex min-h-9 items-center gap-3"><input type="checkbox" checked={f.enabled} disabled={locked} onChange={e=>changePackage({...pkg,files:pkg.files.map(v=>v.id===f.id?{...v,enabled:e.target.checked}:v)})}/><span className="break-all">{f.name} · {(f.original.size/1024/1024).toFixed(2)} მბ</span></label>
          <p className="font-medium">{f.enabled ? summary.state==="done" ? `მზადაა · ${found} ბინა` : summary.label : "გამოტოვებულია"}</p>
          {f.enabled && selected.length>0 && <details open={summary.failed>0 || summary.state==="reading"}><summary className="cursor-pointer text-xs text-petrol/80">გვერდების წაკითხვა ({summary.done} / {summary.total})</summary><ul className="mt-2 space-y-2">{selected.map(part=>{const r=reads[part.id],q=retryQuotes[part.id];return <li key={part.id} className="space-y-1 rounded-md bg-surface-2 p-2"><p>{partLabel(part)}: {r?.status==="done" ? `მზადაა · ${r.extraction?.units.length??0} ბინა` : r?.status==="reading" ? "იკითხება, დაელოდეთ" : r?.status==="failed" ? "ვერ წაიკითხა" : "ელოდება"}</p>{r?.error && <p className="text-danger">{r.error}</p>}{r?.status==="failed" && <>{q ? <><p>ამ გვერდის მაქსიმალური ხარჯი: {dollars(q.reserve,true)}.</p><Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>void readRetry(part.id)}>მხოლოდ ამ გვერდის თავიდან წაკითხვა ({dollars(q.reserve,true)}-მდე)</Button></> : <Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>void quoteRetry(part.id)}>ამ გვერდის თავიდან წაკითხვის ფასი</Button>}</>}</li>;})}</ul></details>}
          <Button className="max-w-full whitespace-normal" variant="danger" disabled={locked} onClick={()=>{const next=removePackageFile(pkg,f.id);changePackage(next.files.length?next:null);}}>ფაილის ამოღება</Button>
          {f.enabled && pkg.parts.filter(p=>p.fileId===f.id).length>1 && <details><summary className="cursor-pointer text-xs text-petrol/80">წასაკითხი გვერდების არჩევა</summary><div className="mt-2 grid grid-cols-3 gap-2">{pkg.parts.filter(p=>p.fileId===f.id).map(p=><label key={p.id} className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={!pkg.excludedParts?.includes(p.id)} disabled={locked} onChange={e=>changePackage({...pkg,excludedParts:e.target.checked ? pkg.excludedParts?.filter(id=>id!==p.id) : [...(pkg.excludedParts??[]),p.id]})}/>გვერდი {p.page}</label>)}</div></details>}
          {pkg.workbooks.filter(w=>w.fileId===f.id && f.enabled).map(w=><div key={w.fileId}>{w.sheets.map((s,i)=><label key={s.name} className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={w.choices[i].enabled} disabled={locked} onChange={e=>changePackage({...pkg,workbooks:pkg.workbooks.map(book=>book===w?{...w,choices:w.choices.map((c,n)=>n===i?{...c,enabled:e.target.checked}:c)}:book)})}/>{s.name} · {s.rows.length} რიგი{s.hidden?" (დამალული)":""}</label>)}</div>)}
        </li>;
      })}</ul>
      {!estimate && !busy && (!result || unread.some(p=>!reads[p.id] || reads[p.id].status==="waiting")) && <div className="flex flex-wrap gap-2"><Button className="max-w-full whitespace-normal" variant={result?"secondary":"primary"} disabled={locked} onClick={()=>void estimatePackage()}>{result?"დარჩენილი გვერდების ფასის შეფასება":"ფასის შეფასება და წაკითხვა"}</Button><Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>{const input=packageReviewInput(pkg,emptyExtraction(),basis.current);if(!input.sheets.length || pkg.files.some(f=>f.enabled && !pkg.workbooks.some(w=>w.fileId===f.id))){setError("ხელით წაკითხვა მხოლოდ Excel-სა და CSV-ზეა. PDF-სა და სურათებზე ჯერ ფასი შეაფასეთ.");return;}setResult({extraction:emptyExtraction(),input});setPhase("review");}}>ცხრილის ხელით შემოწმება (უფასო)</Button></div>}
      {estimate && <div className="space-y-3 rounded-lg border border-brand-600/40 bg-surface p-4 text-sm text-petrol"><p>მაქსიმალური დამატებითი ხარჯი: <strong>{dollars(estimate.ceiling,true)}</strong> · {estimate.steps} ნაბიჯი. შედის დარჩენილი გვერდების წაკითხვა და ყველა წაკითხული ფაილის საერთო შედარება. პაკეტის მაქსიმუმია {dollars(AI_PACKAGE_CAP_USD*1e6)}.</p><p>მითითებული თანხა მაქსიმუმია; ნამდვილი ხარჯი ჩვეულებრივ ნაკლებია.</p><div className="flex flex-wrap gap-2"><Button className="max-w-full whitespace-normal" variant="primary" disabled={locked} onClick={()=>void readPackage()}>გაგრძელება ({dollars(estimate.ceiling,true)}-მდე)</Button><Button className="max-w-full whitespace-normal" disabled={locked} onClick={()=>setEstimate(null)}>გაუქმება</Button></div></div>}
    </>}
    {result && resolved && <div ref={reviewArea} className="scroll-mt-52 space-y-4">
      <p className="text-sm font-semibold text-petrol">შემოთავაზება მზადაა. საიტზე ჯერ არაფერი შეცვლილა.</p>
      {unread.length>0 && <Callout>არ წაკითხულა: {unread.map(partLabel).join("; ")}. ქვემოთ მხოლოდ წაკითხული მონაცემებია. არმოცემული ძველი ბინები დარჩება.</Callout>}
      {resolved.questions.length>0 && <div className="space-y-3 rounded-lg border border-brand-600/40 p-4"><p className="font-medium text-petrol">კითხვები ფაილებზე</p>{resolved.questions.map(q=><label key={q.id} className="block space-y-2 text-sm text-petrol">{q.prompt}<select className={control} value={answers[q.id]??""} onChange={e=>setAnswers({...answers,[q.id]:e.target.value})}><option value="">აირჩიეთ პასუხი</option>{q.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>)}</div>}
      {result.extraction.facts.length>0 && onFacts && <details open className="rounded-lg border border-rule p-4"><summary className="cursor-pointer text-sm font-semibold text-petrol">პროექტის შემოთავაზებული მონაცემები</summary><p className="my-3 text-xs text-petrol/70">მონიშნეთ მხოლოდ გადამოწმებული ფაქტები. ეს არჩევანი ფორმას შეავსებს; გამოქვეყნებასა და შენახვას შემდეგ დააჭერთ.</p><ul className="space-y-3">{result.extraction.facts.map((f,i)=>{const issues:typeof parsedFacts.issues=[],parsed=proposedFacts([f],issues);return <li key={i} className="text-sm text-petrol"><label className="flex gap-3"><input type="checkbox" checked={factSelection[f.field]===i} disabled={Object.keys(parsed).length===0 || locked} onChange={e=>setFactSelection({...factSelection,[f.field]:e.target.checked?i:-1})}/><span><strong>{factLabel(f.field)} · შემოთავაზება</strong>: {Object.keys(parsed).length?factDisplay(parsed[f.field as keyof ProjectDoc],f.field):"მონაცემი ვერ შემოწმდა"}<span className="block text-xs text-petrol/70">{sourceText(f.source)}</span></span></label></li>;})}</ul><Button className="mt-4 max-w-full whitespace-normal" disabled={locked || !Object.keys(parsedFacts.facts).length || resolved.questions.length>0} onClick={()=>onFacts(parsedFacts.facts,Object.keys(parsedFacts.facts))}>გადამოწმებული მონაცემებით ფორმის შევსება</Button></details>}
      {pkg && onDrawing && result.extraction.drawings.length>0 && <DrawingReview drawings={result.extraction.drawings} pkg={pkg} units={previewUnits.length?previewUnits:[...current]} vip={vip} disabled={locked || resolved.questions.length>0 || workbookQuestions>0} onKeep={onDrawing}/>}
      {result.extraction.missing.length>0 && <div className="space-y-2 rounded-lg border border-rule p-4"><p className="text-sm font-semibold text-petrol">დეველოპერთან მოსათხოვი / არ წაკითხული</p><ul className="list-disc space-y-1 pl-5 text-sm text-petrol/80">{result.extraction.missing.map((m,i)=><li key={i}>{m}</li>)}</ul><Button className="max-w-full whitespace-normal" onClick={()=>{const url=URL.createObjectURL(new Blob([result.extraction.missing.join("\n")],{type:"text/plain;charset=utf-8"})),link=document.createElement("a");link.href=url;link.download="developer-questions.txt";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>სიის ჩამოტვირთვა</Button></div>}
      {(result.input.sheets.length>0 || resolved.board.units.length>0 || resolved.board.issues.length>0) && <AvailabilityImport key={`${revision}:${JSON.stringify(answers)}`} current={current} initialInput={result.input} additionalBoard={resolved.board} disabled={locked || resolved.questions.length>0} onApply={applyBoard} applyLabel={applyLabel} onPreview={preview} keepAbsentBlocks={keepAbsentBlocks} keepMissing={unread.length>0} startReviewing/>}
    </div>}
    {busy && phase!=="preparing" && <Button className="max-w-full whitespace-normal" onClick={()=>abort.current?.abort()}>წაკითხვის შეწყვეტა (მიღებული შედეგები დარჩება)</Button>}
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
        </div><label className="flex items-start gap-3"><input type="checkbox" checked={confirmed[i] ?? false} disabled={disabled || busy !== null || kept[i]} onChange={e => setConfirmed({ ...confirmed, [i]: e.target.checked })} />ნახაზი გადავამოწმე. {d.printedNumbers.length ? "ჩამოთვლილი ნომრები უშუალოდ ამ ნახაზზე წერია და სწორ ბინებს ეკუთვნის." : "მხოლოდ ფართით მსგავს მაგალითად დავტოვებ."}</label><Button className="max-w-full whitespace-normal" disabled={disabled || busy !== null || !confirmed[i] || kept[i] || unmatched.length > 0} onClick={() => void keep(i)}>{kept[i] ? "ფორმაში დამატებულია" : "ამ ნახაზის დატოვება და ფორმაში დამატება"}</Button></> : <Button className="max-w-full whitespace-normal" disabled={disabled || busy !== null} onClick={() => void preview(i)}>ნახაზის ნახვა</Button>}
      </li>;
    })}</ul></details>;
}
