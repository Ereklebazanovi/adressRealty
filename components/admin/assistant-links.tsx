"use client";

import { useEffect, useRef, useState } from "react";
import { LINK_BYTES, LINK_COPY, fileBudget, attachmentLinksIn, linkSize, selectionProblem, plainLinkError, type LinkFile, type LinkListing } from "@/lib/assistant-links";
import { downloadLinkFile } from "@/lib/assistant-link-client";

/** The office chooses before any transfer. Completed Files go through the
 * drop handler; failures/cancellation retain only fully prepared successes.
 * Catalogue drawings and page photos start chosen for a new project only: in
 * an edit they would add pictures to what was asked as a status refresh. */
export function AssistantLinks({ url, token, pictures, onAttach, onBusy, onClose, onConsumed, onDone }: {
  url:string; token():Promise<string>; pictures:boolean; onAttach(file:File, sourceLink?:string, drawing?:string):Promise<boolean>; onBusy(busy:boolean):void; onClose():void; onConsumed(url:string, name:string):void; onDone():void;
}) {
  const [listing,setListing]=useState<LinkListing|null>(null),[chosen,setChosen]=useState<string[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[downloading,setDownloading]=useState(false);
  const [states,setStates]=useState<Record<string,string>>({}),[amount,setAmount]=useState({file:"",bytes:0,total:0});
  const [completed,setCompleted]=useState<string[]>([]);
  const abort=useRef<AbortController|null>(null);
  async function request(body:object,signal:AbortSignal) {
    return fetch("/api/admin/assistant/links",{method:"POST",headers:{authorization:"Bearer "+await token(),"content-type":"application/json"},body:JSON.stringify(body),signal});
  }
  useEffect(()=>{
    const controller=new AbortController();abort.current=controller;onBusy(true);
    void (async()=>{
      try{
        const response=await fetch("/api/admin/assistant/links",{method:"POST",headers:{authorization:"Bearer "+await token(),"content-type":"application/json"},body:JSON.stringify({action:"list",urls:attachmentLinksIn(url)}),signal:controller.signal});
        const body=await response.json();if(!response.ok)throw new Error(body.error??LINK_COPY.temporary);
        if(controller.signal.aborted)return;setListing(body);setChosen(body.files.filter((f:LinkFile)=>f.selected&&(pictures||!f.drawing&&!f.photo)).map((f:LinkFile)=>f.id));
      }catch(e){if(!controller.signal.aborted)setError(plainLinkError(e));}
      finally{if(!controller.signal.aborted){setLoading(false);onBusy(false);}}
    })();
    return()=>{controller.abort();abort.current?.abort();onBusy(false);};
  },[url,token,onBusy,pictures]);
  // Successful files still count toward this link's allowance on a manual retry.
  // Include their tickets in each approval so selecting more cannot reset caps.
  const approved=listing?.files.filter(f=>chosen.includes(f.id)||completed.includes(f.id))??[];
  const selected=approved.filter(f=>!completed.includes(f.id)),budget=selected.reduce((n,f)=>n+fileBudget(f),0),used=approved.filter(f=>completed.includes(f.id)).reduce((n,f)=>n+fileBudget(f),0),problem=selected.length?selectionProblem(approved):null;
  async function download(){
    if(!selected.length||problem||downloading)return;
    const controller=new AbortController();abort.current=controller;setDownloading(true);onBusy(true);setError("");let transferred=0;
    try{
      const response=await request({action:"select",tickets:approved.map(f=>f.ticket)},controller.signal),selection=await response.json();if(!response.ok)throw new Error(selection.error??LINK_COPY.changed);
      // One refused file must not cost the others (Emin, 2026-10-15: a price
      // sheet Google would not export stopped the photo after it). Each failure
      // stays on its own row with its reason; only cancellation stops the run.
      let failed=0;
      for(const file of selected){
        try{
          setStates(old=>({...old,[file.id]:"იტვირთება"}));setAmount({file:file.id,bytes:0,total:transferred});
          const response=await request({action:"download",ticket:selection.ticket,id:file.id},controller.signal);
          const original=await downloadLinkFile(response,file,controller.signal,bytes=>setAmount({file:file.id,bytes,total:transferred+bytes}),LINK_BYTES-used-transferred);
          if(controller.signal.aborted)throw new DOMException("Cancelled","AbortError");
          setStates(old=>({...old,[file.id]:"მზადდება"}));if(!await onAttach(original,file.links?.[0]??attachmentLinksIn(url)[0],file.drawing))throw new Error(LINK_COPY.changed);
          setCompleted(old=>[...old,file.id]);transferred+=original.size;setStates(old=>({...old,[file.id]:"დამატებულია"}));for(const link of file.links??attachmentLinksIn(url))onConsumed(link,file.name);
        }catch(e){
          if(controller.signal.aborted)throw e;
          failed++;setChosen(old=>old.filter(id=>id!==file.id));setStates(old=>({...old,[file.id]:plainLinkError(e)}));
        }
      }
      // A refused link must not block sending what the office attaches by hand.
      if(failed)for(const link of attachmentLinksIn(url))onConsumed(link,"");
      if(failed){setError(failed===selected.length?"არჩეული ფაილები ვერ ჩამოიტვირთა. მიზეზი თითოეულ ფაილთან წერია.":`${failed} ფაილი ვერ ჩამოიტვირთა, მიზეზი ფაილთან წერია. დანარჩენი დაემატა.`);return;}
      // The first live test (2026-10-08) left a finished picker open at "0 files";
      // a complete download closes it and the composer says what comes next.
      for(const link of attachmentLinksIn(url))onConsumed(link,"");
      onDone();
    }catch(e){setError(controller.signal.aborted?"ჩამოტვირთვა შეწყდა. დამატებული ფაილები შენარჩუნებულია.":plainLinkError(e));}
    finally{setDownloading(false);onBusy(false);}
  }
  function row(file:LinkFile){return <label key={file.id} className="flex min-w-0 items-start gap-3 rounded-lg px-2 py-2 hover:bg-surface-2"><input type="checkbox" aria-label={file.name} checked={chosen.includes(file.id)} disabled={downloading||!!file.disabled||completed.includes(file.id)} onChange={e=>setChosen(old=>e.target.checked?[...old,file.id]:old.filter(id=>id!==file.id))} className="mt-1 shrink-0 accent-brand-600"/><span className="min-w-0 flex-1"><span className="block break-words text-sm text-petrol/90">{file.name}</span><span className="block text-xs text-petrol/70">{file.mime.startsWith("video/")?"ვიდეო":file.name.split(".").at(-1)?.toUpperCase()} · {file.size===null?"ზომა ჩამოტვირთვისას დაზუსტდება":linkSize(file.size)}</span>{(file.disabled||states[file.id])&&<span className="mt-1 block text-xs text-petrol/80">{file.disabled||states[file.id]}</span>}</span></label>;}
  return <section aria-label="ბმულის ფაილები" data-link-picker className="mb-3 overflow-hidden rounded-xl border border-rule bg-surface-2 p-3">
    <div className="mb-2 flex items-start justify-between gap-3"><h2 className="min-w-0 break-words text-sm font-semibold">{listing?.name??"ბმულის ფაილები"}</h2><button type="button" disabled={downloading} onClick={onClose} className="shrink-0 text-xs text-petrol/70">დახურვა</button></div>
    {loading&&<p role="status" className="text-sm text-petrol/70">ფაილების სია მზადდება...</p>}
    {listing&&<>{listing.files.length>20&&!chosen.length&&!completed.length&&<p className="mb-2 text-xs leading-relaxed text-petrol/80">საქაღალდე დიდია. გახსენით საჭირო საქაღალდეები და მონიშნეთ ფასების სია და რამდენიმე ფოტო.</p>}<div className="max-h-[min(28dvh,240px)] overflow-y-auto">{listing.files.filter(f=>!f.folder).map(row)}{listing.folders.filter(folder=>folder.deeper||listing.files.some(f=>f.folder===folder.id)).map(folder=><details key={folder.id} open={!folder.deeper&&listing.files.length<=20} className="border-t border-rule pt-1"><summary className="cursor-pointer break-words py-2 text-sm font-medium">{folder.name}</summary>{folder.deeper?<p className="pb-2 text-xs text-petrol/70">ამ ქვესაქაღალდის ბმული ცალკე დაამატეთ.</p>:listing.files.filter(f=>f.folder===folder.id).map(row)}</details>)}</div><p className="mt-2 text-xs text-petrol/70">ვიდეოები ცალკე ემატება.</p><p className="mt-2 text-xs tabular-nums text-petrol/80">არჩეულია {selected.length} ფაილი · {linkSize(budget)}{selected.some(f=>f.size===null)?" (ზედა ზღვარი)":""}</p></>}
    {(error||problem)&&<p role="status" className="mt-3 text-sm leading-relaxed text-petrol/90" data-link-refusal>{error||problem}</p>}
    {downloading&&<div role="status" data-link-progress className="mt-3 space-y-2 text-xs text-petrol/80"><p className="break-words">{listing?.files.find(f=>f.id===amount.file)?.name}</p><progress aria-label="ჩამოტვირთვა" max={Math.max(1,budget)} value={Math.min(amount.total,budget)} className="h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-brand-600 [&::-moz-progress-bar]:bg-brand-600"/><p>{linkSize(amount.bytes)} · სულ {linkSize(amount.total)}</p><button type="button" onClick={()=>abort.current?.abort()} className="rounded-lg border border-rule px-3 py-2">შეჩერება</button></div>}
    {listing&&!downloading&&<button type="button" disabled={loading||!selected.length||!!problem} onClick={()=>void download()} className="mt-3 rounded-lg bg-brand-600 px-3 py-2 text-sm text-on-brand disabled:opacity-50">არჩეული ფაილების დამატება</button>}
    {!listing&&!loading&&attachmentLinksIn(url).length>0&&<p className="mt-2 text-xs text-petrol/70">შეგიძლიათ ფაილი პირდაპირ დაამატოთ.</p>}
  </section>;
}
