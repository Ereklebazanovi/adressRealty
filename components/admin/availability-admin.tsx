"use client";

import { useCallback, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { AlertTriangle, Check, FileDown, Grid3x3, Trash2 } from "lucide-react";
import { BoardConflictError, deleteBoard, readBoardOnce, saveBoard, type StoredBoard } from "@/lib/firebase/availability-admin";
import { readProject } from "@/lib/firebase/projects-admin";
import type { UnitPlan } from "@/lib/data";
import type { LayoutImage } from "@/lib/data";
import type { ProjectDoc } from "@/lib/projects";
import { pick, sourceLocale } from "@/lib/i18n";
import { XLSX_MIME } from "@/lib/xlsx";
import { useAuth } from "./auth-provider";
import { AvailabilityDirectEdit } from "./availability-direct-edit";
import { AvailabilityImport } from "./availability-import";
import { availabilityWorkbook } from "./availability-template";
import { refreshSite } from "./refresh-site";
import { Button, Callout, SectionCard } from "./ui";
import { availabilityUi as ui, formatWhen } from "./copy";

/**
 * Daily edits and bulk review share a board but save independently of the
 * project's text and photos. The expected rows are captured at file upload,
 * not at confirmation: a colleague's intervening sale must stop that upload.
 * A failed read stays a failure, never masquerading as an empty board.
 */
// The unlinked reader supplies its own input UI, while the office always
// gets the plain workbook review. Both use this one conflict-checked save.
export type BoardImportProps = Pick<ComponentProps<typeof AvailabilityImport>, "current" | "disabled" | "onApply" | "onBusyChange"> & {
  sessionKey: string;
  vip: boolean;
  onFacts?: (facts: Partial<ProjectDoc>, fields: string[]) => void;
  onDrawing?: (drawing: LayoutImage) => void;
};
export type BoardImportRenderer = (props: BoardImportProps) => ReactNode;

export function AvailabilityAdmin({slug,onChanged,onFacts,onDrawing,vip=false,onImportBusyChange,renderImport}:{slug:string;onChanged?:(board:StoredBoard|null)=>void;onFacts?:(facts:Partial<ProjectDoc>,fields:string[])=>void;onDrawing?:(drawing:LayoutImage)=>void;vip?:boolean;onImportBusyChange?:(busy:boolean)=>void;renderImport?:BoardImportRenderer}) {
  const {user}=useAuth();
  const [board,setBoard]=useState<StoredBoard|null|undefined>(undefined);
  const [plans,setPlans]=useState<UnitPlan[]>([]);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [importBusy,setImportBusy]=useState(false);
  const importing=useCallback((value:boolean)=>{setImportBusy(value);onImportBusyChange?.(value);},[onImportBusyChange]);
  useEffect(()=> {
    let alive=true;
    void readBoardOnce(slug).then(value=>{if(alive)setBoard(value);},()=>{if(alive)setError("ბინების ცხრილი ვერ ჩაიტვირთა. განაახლეთ გვერდი და სცადეთ ხელახლა.");});
    void readProject(slug).then(doc=>{if(alive)setPlans(doc?.plans??[]);},()=>{});
    return ()=>{alive=false;};
  },[slug]);
  function changed(value:StoredBoard|null) {setBoard(value);onChanged?.(value);}
  function download() {
    const bytes=availabilityWorkbook(board?.units??[],plans.map(plan=>plan.boardPlan || pick(plan.name,sourceLocale)).filter(Boolean));
    const url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:XLSX_MIME}));
    const link=document.createElement("a");link.href=url;link.download=`${slug}-availability.xlsx`;
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function remove() {
    if(!user || importBusy || !confirm(ui.removeConfirm)) return;
    setBusy(true);setError("");
    try {await deleteBoard(slug);await refreshSite(user);changed(null);setNotice(ui.saved);}
    catch {setError(ui.failed);} finally {setBusy(false);}
  }
  const importProps: BoardImportProps = {current:board?.units??[], sessionKey:`project:${slug}`, onBusyChange:importing, disabled:board===undefined || busy, onFacts, onDrawing, vip, onApply:async (units,fileName,basis)=> {
    if(!user || board===undefined) throw new Error("დაელოდეთ ცხრილის ჩატვირთვას.");
    setNotice("");
    try {
      const saved=await saveBoard(slug,units,fileName,user.uid,board ? {...board,units:basis} : null);
      changed(saved);
      const refreshed=await refreshSite(user);
      setNotice(refreshed==="refreshed" ? ui.saved : ui.savedDelayed);
    } catch(failure) {
      if(failure instanceof BoardConflictError) {
        try {changed(await readBoardOnce(slug));} catch {setError(ui.failed);}
        throw new Error(ui.conflict);
      }
      throw new Error(ui.failed);
    }
  }};
  return <SectionCard id="availability-board" icon={<Grid3x3 className="size-4"/>} title={ui.title} hint="ერთი ბინის ცვლილება ქვემოთ გააკეთეთ. საერთო ცვლილებებისთვის ატვირთეთ ბინების Excel ან CSV ცხრილი.">
    <div className="space-y-4">
      {error && <Callout tone="danger" icon={<AlertTriangle className="size-4"/>}>{error}</Callout>}
      {notice && <Callout tone="success" icon={<Check className="size-4"/>}>{notice}</Callout>}
      {board && !importBusy && <AvailabilityDirectEdit slug={slug} board={board} onChanged={changed}/>}
      <details open={!board} className="rounded-lg border border-rule p-4">
        <summary className="cursor-pointer text-sm font-medium text-petrol">{board ? "Excel / CSV ცხრილი / საერთო ცვლილებები" : "ბინების პირველი ატვირთვა"}</summary>
        <div className="mt-4 space-y-4">
          {board && <p className="text-xs text-petrol/70">{ui.current(board.fileName,board.units.length,formatWhen(board.updatedAt))}</p>}
          {renderImport ? renderImport(importProps) : <AvailabilityImport {...importProps}/>}
          <div className="flex flex-wrap gap-2">
            <Button icon={<FileDown className="size-4"/>} onClick={download} disabled={board===undefined || busy || importBusy}>{board ? ui.downloadCurrent : ui.download}</Button>
            {board && <Button variant="ghost" icon={<Trash2 className="size-4"/>} disabled={busy || importBusy} onClick={()=>void remove()}>{ui.remove}</Button>}
          </div>
        </div>
      </details>
    </div>
  </SectionCard>;
}
