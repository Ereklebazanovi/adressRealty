"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Upload } from "lucide-react";
import type { WorkbookSheet } from "@/lib/xlsx-read";
import { readPackageWorkbook } from "@/lib/ai-import-prepare";
import { IMPORT_FIELDS, answerPrice, chooseSheet, completeBoard, groupIssues, initialChoices, openQuestions, reviewBoard, validateProposedBoard, type ImportIssue, type ImportQuestion, type ProposedBoard, type SheetChoice } from "@/lib/availability-import";
import { STATUS_WORD_KA, VIEW_WORD_KA, type AvailabilityUnit } from "@/lib/availability";
import { plansFromBoard } from "@/lib/project-board";
import { pick, sourceLocale } from "@/lib/i18n";
import { formatAmount } from "@/lib/utils";
import { Button, Callout } from "./ui";
import { mergeSourceBoards, proposeWorkbookGroups } from "@/lib/ai-import-review";

/**
 * One review for every input source. This component owns no account or write:
 * an existing project commits through a transaction, a new project keeps the
 * accepted rows locally until publication. The visible choices are identical.
 */
export type ReviewInput = { name: string; sheets: WorkbookSheet[]; choices: SheetChoice[]; basis: AvailabilityUnit[]; groups?: number[] };
export function AvailabilityImport({ current, onApply, applyLabel = "ცხრილის შენახვა", disabled = false, initialInput, additionalBoard, onPreview, keepAbsentBlocks = false, keepMissing = false, startReviewing = false, onBusyChange }: {
  current: readonly AvailabilityUnit[];
  onApply: (units: AvailabilityUnit[], fileName: string, basis: AvailabilityUnit[]) => Promise<void>;
  applyLabel?: string;
  disabled?: boolean;
  initialInput?: ReviewInput;
  additionalBoard?: ProposedBoard;
  onPreview?: (units: AvailabilityUnit[], questions: number, files: Record<string,number>) => void;
  keepAbsentBlocks?: boolean;
  keepMissing?: boolean;
  startReviewing?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<{ name: string; sheets: WorkbookSheet[]; basis: AvailabilityUnit[] } | null>(initialInput ?? null);
  const [choices, setChoices] = useState<SheetChoice[]>(initialInput?.choices ?? []);
  const [reviewing, setReviewing] = useState(startReviewing);
  const [ack, setAck] = useState(false);
  const [missing, setMissing] = useState<"" | "keep" | "sold">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [blankStatusBulk, setBlankStatusBulk] = useState<SheetChoice["blankStatus"]>("available");
  const [sourceWinners, setSourceWinners] = useState<Record<string,string>>({});
  const sequence = useRef(0);
  useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false); }, [busy, onBusyChange]);
  const merged = useMemo(()=> {
    if (!file) return null;
    return mergeSourceBoards([...proposeWorkbookGroups(file.sheets,choices,initialInput?.groups),...(additionalBoard ? [additionalBoard] : [])],sourceWinners);
  },[file,choices,additionalBoard,initialInput?.groups,sourceWinners]);
  const proposal=merged?.board??null;
  const scope = keepAbsentBlocks ? "incoming-blocks" : "all";
  const diff = useMemo(()=>proposal && file ? reviewBoard(file.basis,proposal.units,scope) : null,[file,proposal,scope]);
  const keptBlocks = useMemo(()=>proposal && file ? reviewBoard(file.basis,proposal.units).missing.length - reviewBoard(file.basis,proposal.units,scope).missing.length : 0,[file,proposal,scope]);
  const plans = useMemo(()=>proposal ? plansFromBoard([],proposal.units) : [],[proposal]);
  const questions = useMemo(()=>file ? openQuestions(file.sheets,choices) : [],[file,choices]);
  useEffect(() => {
    if(!proposal)return;
    const files:Record<string,number>={};
    for(const source of proposal.sources){const name=source.sheet.split(" / ")[0];files[name]=(files[name]??0)+1;}
    onPreview?.(proposal.units,questions.length+(merged?.conflicts.length??0),files);
  },[proposal,questions.length,merged?.conflicts.length,onPreview]);

  function change(index: number, patch: Partial<SheetChoice>) {
    setChoices(old=>old.map((choice,i)=>i===index ? {...choice,...patch} : choice));
    setReviewing(false); setAck(false); setMissing(""); setError("");
  }
  async function upload(picked: File | undefined) {
    if (!picked) return;
    const ticket=++sequence.current;
    setBusy(true); setError(""); setReviewing(false); setAck(false); setMissing("");
    setBlankStatusBulk("available");
    try {
      // Reuse the local Excel/CSV reader without preparing a package or
      // opening any paid path. The same review still owns every accepted row.
      if (!/\.(xlsx|xls|csv)$/i.test(picked.name)) throw new Error("აირჩიეთ Excel ან CSV ფაილი.");
      const sheets=await readPackageWorkbook(picked);
      if(ticket!==sequence.current) return;
      setFile({name:picked.name,sheets,basis:[...current]}); setChoices(initialChoices(sheets));
    } catch (failure) {
      setFile(null);
      setError(failure instanceof Error && /[\u10a0-\u10ff]/u.test(failure.message) ? failure.message : "ფაილი ვერ წავიკითხეთ. Excel-ში შეინახეთ .xlsx ან CSV UTF-8 ფორმატით და ხელახლა ატვირთეთ.");
    } finally { if(ticket===sequence.current) setBusy(false); }
  }
  async function apply() {
    if(!file || !proposal || proposal.issues.length || !ack || !diff || merged?.conflicts.length || (diff.missing.length && !missing && !keepMissing)) return;
    // An unread page is not evidence of a sale. A partial paid read can add or
    // change known apartments, but cannot mark its missing apartments sold.
    const units=completeBoard(file.basis,proposal.units,keepMissing ? "keep" : missing || "keep",scope);
    if(!validateProposedBoard(units)) {setError("მიღებული ცხრილი ვერ შემოწმდა. გადაამოწმეთ ბინების რაოდენობა და მონაცემები.");return;}
    setBusy(true); setError("");
    try { await onApply(units,file.name,file.basis); setFile(null); }
    catch(failure) {setError(failure instanceof Error ? failure.message : "შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");}
    finally {setBusy(false);}
  }
  const locked=busy || disabled;
  return <div className="space-y-4">
    {!initialInput && <><p className="text-sm text-petrol/80">ატვირთეთ ბინების Excel ან CSV ცხრილი. აირჩიეთ ამ პროექტის ფურცლები და შეამოწმეთ სვეტები. ფაილის ატვირთვა საიტზე არაფერს ცვლის.</p>
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm text-on-brand">
      <Upload className="size-4" />{busy ? "მუშავდება..." : "Excel / CSV-ის არჩევა"}
      <input aria-label="ბინების Excel / CSV" type="file" accept=".xlsx,.xls,.csv" className="sr-only" disabled={locked} onChange={event=>{void upload(event.target.files?.[0]);event.target.value="";}} />
    </label></>}
    {error && <Callout tone="danger" icon={<AlertTriangle className="size-4" />}>{error}</Callout>}
    {file && proposal && diff && <>
      <p className="break-all text-sm font-medium text-petrol">{file.name}</p>
      <ReadyLine questions={questions.length+(merged?.conflicts.length??0)} units={proposal.units.length} issues={proposal.issues.length} />
      {file.sheets.length>0 && <label className="block text-sm text-petrol">ცარიელი სტატუსი ჩაითვალოს:
        <select disabled={locked} className={control} value={blankStatusBulk} onChange={event=>{
          const value=event.target.value as SheetChoice["blankStatus"];
          setBlankStatusBulk(value);setChoices(old=>old.map(choice=>choice.enabled ? {...choice,blankStatus:value} : choice));setReviewing(false);setAck(false);
        }}>{Object.entries(STATUS_WORD_KA).map(([value,label])=><option value={value} key={value}>{label}</option>)}<option value="">არ ვიცი, თითო ბინაზე შევამოწმებ</option></select>
        <span className="mt-1 block text-xs text-petrol/70">დეველოპერები გაყიდულ ბინას ფაილიდან შლიან და დაჯავშნილს წერენ, ამიტომ ცარიელი ჩვეულებრივ თავისუფალს ნიშნავს.</span>
      </label>}
      {questions.length>0 && <Questions questions={questions} sheets={file.sheets} choices={choices} disabled={locked}
        onChange={next=>{setChoices(next);setReviewing(false);setAck(false);setMissing("");setError("");}} />}
      {merged?.conflicts.map(conflict=><label key={conflict.id} className="block rounded-lg border border-brand-600/40 p-3 text-sm text-petrol">ფაილებში ბინის მონაცემები განსხვავდება. რომელი ფაილის მონაცემებით გავაგრძელოთ?
        <select disabled={locked} className={control} value={sourceWinners[conflict.id]??""} onChange={e=>{setSourceWinners({...sourceWinners,[conflict.id]:e.target.value});setAck(false);}}><option value="">აირჩიეთ ფაილი</option>{conflict.files.map(name=><option key={name}>{name}</option>)}</select>
      </label>)}
      {file.sheets.length>0 && <fieldset disabled={locked} className="min-w-0 space-y-3 disabled:opacity-60">
        <legend className="mb-2 text-sm font-semibold text-petrol">ფურცლები, რომლებიც ამ პროექტს ეკუთვნის</legend>
        {file.sheets.map((sheet,index)=> {
          const choice=choices[index];
          const header=sheet.rows[choice.headerRow] ?? [];
          const width=Math.max(header.length,...sheet.rows.slice(choice.headerRow+1,choice.headerRow+6).map(row=>row.length));
          return <div key={index} className="min-w-0 rounded-lg border border-rule p-3">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-petrol">
              <input type="checkbox" checked={choice.enabled} onChange={e=>change(index,{enabled:e.target.checked})} />
              <span className="break-all">{sheet.name}{sheet.hidden ? " (დამალული ფურცელი)" : ""}</span>
            </label>
            {choice.enabled && <details className="mt-2">
              <summary className="cursor-pointer text-xs text-petrol/70">სვეტების ხელით შეცვლა (ჩვეულებრივ საჭირო არ არის)</summary>
              <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs text-petrol/80">სათაურების რიგი
                  <input type="number" min={1} max={sheet.rows.length} value={choice.headerRow+1} className={control} onChange={e=> {
                    const row=Math.max(0,Math.min(sheet.rows.length-1,Number(e.target.value)-1));
                    const inferred=chooseSheet({...sheet,rows:[sheet.rows[row] ?? []]},file.sheets.length);
                    change(index,{headerRow:row,columns:inferred.columns,grouping:inferred.grouping});
                  }} />
                </label>
                <label className="text-xs text-petrol/80">გეგმარებები დავაჯგუფოთ
                  <select className={control} value={choice.grouping} onChange={e=>change(index,{grouping:e.target.value as SheetChoice["grouping"]})}>
                    <option value="">აირჩიეთ</option><option value="layout">გეგმარების სახელით</option><option value="bedrooms">საძინებლების რაოდენობით</option><option value="single">ყველა ერთ ჯგუფში</option>
                  </select>
                </label>
                {IMPORT_FIELDS.filter(field=>!(field.key==="plan" && choice.grouping!=="layout") && !(field.key==="bedrooms" && choice.grouping!=="bedrooms")).map(field=><label key={field.key} className="min-w-0 text-xs text-petrol/80">{field.label}
                  <select className={control} value={choice.columns[field.key] ?? ""} onChange={e=>change(index,{columns:{...choice.columns,[field.key]:e.target.value==="" ? undefined : Number(e.target.value)}})}>
                    <option value="">აირჩიეთ სვეტი</option>
                    {!["number","floor","area","plan","bedrooms"].includes(field.key) && <option value={-1}>{field.key==="price" ? "ფასი მოთხოვნით" : field.key==="status" ? "ტექსტური ნიშნები / ცარიელი სტატუსი" : "ასეთი სვეტი არ არის"}</option>}
                    {Array.from({length:width},(_,col)=><option key={col} value={col}>{col+1}. {String(header[col] ?? "უსათაურო სვეტი")}</option>)}
                  </select>
                  {(choice.columns[field.key] ?? -1)>=0 && <span className="mt-1 block break-all leading-relaxed">მაგ.: {sheet.rows.slice(choice.headerRow+1,choice.headerRow+4).map(row=>String(row[choice.columns[field.key]!] ?? "ცარიელი")).join(" · ")}</span>}
                </label>)}
                <label className="text-xs text-petrol/80">ცარიელი სტატუსი ნიშნავს
                  <select className={control} value={choice.blankStatus} onChange={e=>change(index,{blankStatus:e.target.value as SheetChoice["blankStatus"]})}>
                    <option value="">არ ვიცი, შემოწმებაა საჭირო</option>{Object.entries(STATUS_WORD_KA).map(([value,label])=><option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
                <label className="text-xs text-petrol/80">ბლოკი, თუ სვეტში არ წერია
                  <input className={control} value={choice.defaultBlock} maxLength={20} onChange={e=>change(index,{defaultBlock:e.target.value})} />
                </label>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-petrol/70">ორი „Balcony“ ან ორი ფასი? სვეტები ნომრით განსხვავდება; მაგალითები არჩევაში დაგეხმარებათ. სრული ფასი აირჩიეთ დოლარში. ფერები სტატუსს არ განსაზღვრავს. ხედიდან ვინარჩუნებთ ამოცნობილ მნიშვნელობებს.</p>
              {choice.excludedRows.length>0 && <p className="mt-2 text-xs text-petrol/80">გამოტოვებული რიგები: {choice.excludedRows.map(row=>row+1).join(", ")} <button type="button" className="underline" onClick={()=>change(index,{excludedRows:[]})}>ყველას დაბრუნება</button></p>}
            </details>}
          </div>;
        })}
      </fieldset>}
      <Button disabled={locked || questions.length>0 || !!merged?.conflicts.length} onClick={()=>{setReviewing(true);setAck(false);}}>შედეგის შემოწმება</Button>
      {reviewing && <div className="space-y-4 rounded-lg border border-rule bg-surface-2 p-4">
        <p className="font-medium text-petrol">{proposal.units.length} ბინა · {proposal.issues.length} შეცდომა</p>
        {proposal.issues.length>0 && <>
          <Callout tone="danger" icon={<AlertTriangle className="size-4" />}>შენახვა შეჩერებულია. გაასწორეთ სვეტების არჩევანი ან ფაილი. მხოლოდ არასაბინაო რიგი გამოტოვეთ.</Callout>
          <GroupedIssues issues={proposal.issues} />
          <details><summary className="cursor-pointer text-xs text-petrol/70">ყველა შეცდომა რიგ-რიგად</summary>
          <IssueList issues={proposal.issues} onExclude={issue=> {
            const index=file.sheets.findIndex(sheet=>sheet.name===issue.sheet);
            if(index<0 || issue.row<=choices[index].headerRow+1) return;
            if(confirm(`რიგი ${issue.row} ბინას არ შეიცავს და უნდა გამოვტოვოთ?`)) change(index,{excludedRows:[...choices[index].excludedRows,issue.row-1]});
          }} />
          </details>
        </>}
        <div className="grid gap-2 sm:grid-cols-2">
          {diff.blocks.map(block=><p key={block.block} className="text-sm text-petrol/80">{block.block || "ერთი შენობა"}: {block.total} ბინა ({block.available} თავისუფალი, {block.reserved} დაჯავშნილი, {block.sold} გაყიდული, {block.unavailable} მიუწვდომელი)</p>)}
        </div>
        <p className="text-sm text-petrol">ახალი: {diff.added.length} · ფასი შეიცვალა: {diff.changed.filter(c=>c.before.priceUsd!==c.after.priceUsd).length} · სტატუსი შეიცვალა: {diff.changed.filter(c=>c.before.status!==c.after.status).length} · ფაილში აღარ არის: {diff.missing.length}</p>
        {keptBlocks>0 && <p className="text-sm text-petrol/80">ამ ცხრილში არმოცემული ბლოკებიდან {keptBlocks} ბინა არსებული მონაცემებით დარჩება.</p>
        }
        <details className="text-sm text-petrol/80"><summary className="cursor-pointer">შეცვლილი ბინები ({diff.changed.length})</summary>
          <ul className="mt-2 max-h-72 space-y-2 overflow-auto">{diff.changed.map(({before,after})=><li key={`${after.block}/${after.number}`}>{after.block} {after.number}: {priceText(before.priceUsd)} → {priceText(after.priceUsd)} · {STATUS_WORD_KA[before.status]} → {STATUS_WORD_KA[after.status]} · {before.plan} → {after.plan} · {before.areaSqm} → {after.areaSqm} მ² · სართული {before.floor} → {after.floor}</li>)}</ul>
        </details>
        {diff.missing.length>0 && keepMissing && <p className="text-sm text-petrol">ყველა გვერდი ჯერ არ წაკითხულა. არსებული {diff.missing.length} ბინა უცვლელად დარჩება.</p>}
        {diff.missing.length>0 && !keepMissing && <label className="block text-sm text-petrol">ეს ბინები ფაილში აღარ არის: {diff.missing.map(unit=>`${unit.block} ${unit.number}`).join(", ")}
          <select disabled={locked} className={control} value={missing} onChange={e=>{setMissing(e.target.value as typeof missing);setAck(false);}}>
            <option value="">აირჩიეთ, როგორ მოვიქცეთ</option><option value="keep">დავტოვოთ არსებული მონაცემებით</option><option value="sold">მოვნიშნოთ გაყიდულად</option>
          </select>
        </label>}
        <div><p className="text-sm font-medium text-petrol">საიტის გეგმარებები (მხოლოდ თავისუფალი ბინებიდან)</p>
          {plans.map(plan=><p className="mt-1 text-sm text-petrol/80" key={plan.id}>{pick(plan.name,sourceLocale)}: {plan.areaSqm} მ²{!plan.soldOut && "-დან"} · {plan.soldOut ? "თავისუფალი აღარ არის" : plan.priceFromUsd ? `$${formatAmount(plan.priceFromUsd)}-დან` : "ფასი მოთხოვნით"}</p>)}
        </div>
        {proposal.warnings.length>0 && <details><summary className="cursor-pointer text-sm font-medium text-petrol">შესამოწმებელი მინიშნებები ({proposal.warnings.length})</summary><GroupedIssues issues={proposal.warnings} /></details>}
        <details><summary className="cursor-pointer text-sm text-petrol">ყველა მიღებული ბინა ({proposal.units.length})</summary>
          <div className="mt-3 max-h-96 overflow-auto"><table className="w-full min-w-[700px] text-left text-xs text-petrol/80"><thead><tr>{["ფურცელი / რიგი","ბლოკი","ბინა","სართული","გეგმარება","მ²","ფასი $","სტატუსი","ხედი"].map(label=><th className="p-2" key={label}>{label}</th>)}</tr></thead><tbody>{proposal.units.map((unit,i)=><tr key={i} className="border-t border-rule">{[`${proposal.sources[i].sheet} / ${proposal.sources[i].row}`,unit.block,unit.number,unit.floor,unit.plan,unit.areaSqm,unit.priceUsd ?? "მოთხოვნით",STATUS_WORD_KA[unit.status],unit.views.map(view=>VIEW_WORD_KA[view]).join(", ") || "-"] .map((value,j)=><td className="p-2" key={j}>{value}</td>)}</tr>)}</tbody></table></div>
        </details>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-petrol"><input type="checkbox" disabled={locked} checked={ack} onChange={e=>setAck(e.target.checked)} />შევამოწმე ფურცლები, ფასის სვეტი, ცარიელი სტატუსის მნიშვნელობა და მინიშნებები. შედეგი სწორია.</label>
        <Button variant="primary" busy={busy} disabled={locked || !ack || proposal.issues.length>0 || !!merged?.conflicts.length || (diff.missing.length>0 && !missing && !keepMissing)} onClick={()=>void apply()}>{applyLabel}</Button>
      </div>}
      <Button variant="ghost" disabled={locked} onClick={()=>{setFile(null);setError("");}}>ატვირთვის გაუქმება</Button>
    </>}
  </div>;
}

const control="mt-1 block min-h-11 w-full min-w-0 rounded-md border border-rule bg-surface px-2 py-2 text-sm text-petrol";
const priceText=(price:number|null)=>price===null ? "მოთხოვნით" : `$${formatAmount(price)}`;
function IssueList({issues,onExclude}:{issues:ImportIssue[];onExclude?:(issue:ImportIssue)=>void}) {
  return <ul className="mt-3 max-h-80 space-y-3 overflow-auto text-xs leading-relaxed text-petrol/80">{issues.map((issue,index)=><li key={index} className="break-words">{issue.sheet} · რიგი {issue.row} · {IMPORT_FIELDS.find(field=>field.key===issue.field)?.label ?? "რიგი"}: {issue.message} {issue.value && <strong>{issue.value}</strong>}{onExclude && <button type="button" className="ml-2 min-h-9 underline" onClick={()=>onExclude(issue)}>გამოტოვება (ეს რიგი ბინა არ არის)</button>}</li>)}</ul>;
}

/**
 * One line that says where the upload stands, before any detail: ready, or
 * how many questions are left. The office reads this first.
 */
function ReadyLine({questions,units,issues}:{questions:number;units:number;issues:number}) {
  if (questions>0) return <p className="rounded-md bg-brand-600/10 px-3 py-2 text-sm font-medium text-petrol">დარჩა {questions} კითხვა. უპასუხეთ ქვემოთ, და ბინები მზად იქნება.</p>;
  if (issues>0) return <p className="rounded-md bg-danger/10 px-3 py-2 text-sm font-medium text-petrol">{units} ბინა წაიკითხა, მაგრამ ფაილში {issues} შეცდომაა. დააჭირეთ „შედეგის შემოწმებას“.</p>;
  return <p className="rounded-md bg-brand-600/10 px-3 py-2 text-sm font-medium text-petrol">✓ {units} ბინა მზადაა. დააჭირეთ „შედეგის შემოწმებას“.</p>;
}

const fieldLabel = (field: string) => IMPORT_FIELDS.find(f=>f.key===field)?.label ?? field;

/** The decisions, each with the file's own headings and example values. */
function Questions({questions,sheets,choices,disabled,onChange}:{questions:ImportQuestion[];sheets:WorkbookSheet[];choices:SheetChoice[];disabled:boolean;onChange:(next:SheetChoice[])=>void}) {
  const patch=(index:number,value:Partial<SheetChoice>)=>onChange(choices.map((choice,i)=>i===index ? {...choice,...value} : choice));
  return <div className="space-y-4 rounded-lg border border-brand-600/40 p-3">
    <p className="text-sm font-semibold text-petrol">კითხვები ფაილზე</p>
    {questions.map((question,i)=>{
      if (question.kind==="price") return <div key={i} className="space-y-2 text-sm text-petrol">
        <p>{question.sheets.map(index=>sheets[index].name).join(", ")}: ფაილში ორი ან მეტი ფასია. რომელი ვაჩვენოთ საიტზე?</p>
        <div className="flex flex-wrap gap-2">{question.options.map(option=><Button key={option.header} size="sm" disabled={disabled} onClick={()=>onChange(answerPrice(sheets,choices,question,option.header))}>{option.header} · მაგ.: {option.examples.join(", ")}{option.note ? ` · ${option.note}` : ""}</Button>)}</div>
      </div>;
      if (question.kind==="grouping") {
        const sheet=sheets[question.sheet];
        return <div key={i} className="space-y-2 text-sm text-petrol">
          <p>{sheet.name}: რითი დავაჯგუფოთ ბინები ტიპებად (სტუდიო, 1 საძინებელი...)?</p>
          <div className="flex flex-wrap gap-2">
            {question.bedrooms.map(option=><Button key={"b"+option.column} size="sm" disabled={disabled} onClick={()=>patch(question.sheet,{grouping:"bedrooms",columns:{...choices[question.sheet].columns,bedrooms:option.column}})}>საძინებლები: სვეტი {option.column+1} „{option.header}“ · მაგ.: {option.examples.join(", ")}{option.note ? ` · ${option.note}` : ""}</Button>)}
            {question.layouts.map(option=><Button key={"l"+option.column} size="sm" disabled={disabled} onClick={()=>patch(question.sheet,{grouping:"layout",columns:{...choices[question.sheet].columns,plan:option.column}})}>გეგმარება: „{option.header}“ · მაგ.: {option.examples.join(", ")}{option.note ? ` · ${option.note}` : ""}</Button>)}
            <Button size="sm" variant="ghost" disabled={disabled} onClick={()=>patch(question.sheet,{grouping:"single"})}>ყველა ერთ ჯგუფში</Button>
          </div>
          {question.bedrooms.length===0 && question.layouts.length===0 && <p className="text-xs text-petrol/70">შესაფერისი სვეტი ვერ ვიპოვეთ. ხელით აირჩიეთ ფურცლის „სვეტების ხელით შეცვლაში“.</p>}
        </div>;
      }
      const sheet=sheets[question.sheet], choice=choices[question.sheet], header=sheet.rows[choice.headerRow] ?? [];
      return <label key={i} className="block text-sm text-petrol">{sheet.name}: რომელ სვეტშია „{fieldLabel(question.field)}“?
        <select disabled={disabled} className={control} value="" onChange={e=>patch(question.sheet,{columns:{...choice.columns,[question.field]:Number(e.target.value)}})}>
          <option value="">აირჩიეთ სვეტი</option>
          {question.field==="price" && <option value={-1}>ფასი არ არის (ფასი მოთხოვნით)</option>}
          {header.map((cell,col)=><option key={col} value={col}>{col+1}. {String(cell ?? "უსათაურო სვეტი")}</option>)}
        </select>
      </label>;
    })}
  </div>;
}

/** "288 rows: status is empty" instead of 288 lines saying it. */
function GroupedIssues({issues}:{issues:ImportIssue[]}) {
  return <ul className="space-y-2 text-sm text-petrol">{groupIssues(issues).map(group=><li key={group.message}>
    <strong>{group.issues.length} რიგი:</strong> {group.message}
    <span className="block text-xs text-petrol/70">მაგ.: {group.issues.slice(0,3).map(issue=>`${issue.sheet} · რიგი ${issue.row}${issue.value ? ` (${issue.value})` : ""}`).join("; ")}</span>
  </li>)}</ul>;
}
