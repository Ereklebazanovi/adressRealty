import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyExtraction,type PackagePart,type AiUnit} from "../lib/ai-import";
import {dollars,elapsedLabel,fileReadProgress,importStatus,keepPartOutcome,recoverPartOutcomes} from "../lib/ai-import-progress";
import type {PartOutcome} from "../lib/ai-import-flow";

const parts:PackagePart[]=Array.from({length:3},(_,i)=>({id:`p${i}`,fileId:"prices",name:"ფასები .pdf",kind:"pdf",mediaType:"application/pdf",page:i+1,data:"YQ==",rows:50}));
const unit={block:"2-1",number:"N1",floor:1,plan:"1 საძინებელი",areaSqm:50,priceUsd:50_000,status:"available",views:[],priceOptions:[],blankStatus:true,source:{file:"ფასები .pdf",page:1,sheet:"",row:0}} as AiUnit;
const done:PartOutcome={id:"p0",status:"done",reserve:500_000,paid:12_500,unknown:0,extraction:{...emptyExtraction(),units:[unit]}};

test("checklist states identify waiting, active reading, paid success and named failure, counting repeated apartments once",()=>{
  assert.equal(fileReadProgress(parts,{}).state,"waiting");
  assert.equal(fileReadProgress(parts,{p0:done}).label,"ელოდება · 1 / 3 გვერდი წაკითხულია");
  const active={id:"p1",status:"reading",reserve:500_000,paid:0,unknown:0} as PartOutcome;
  assert.equal(fileReadProgress(parts,{p0:done,p1:active}).state,"reading");
  const failed={...active,status:"failed" as const,error:"გვერდი სრულად ვერ წაიკითხა."};
  const progress=fileReadProgress(parts,{p0:done,p1:failed,p2:{...done,id:"p2"}});
  assert.equal(progress.state,"failed");assert.equal(progress.found,1);assert.equal(progress.failed,1);assert.equal(progress.done,2);
  assert.equal(fileReadProgress(parts,{p0:done,p1:{...done,id:"p1"},p2:{...done,id:"p2"}}).state,"done");
});
test("retry state accumulates earlier charges and can never overwrite an already successful extraction",()=>{
  assert.strictEqual(keepPartOutcome(done,{...done,status:"failed",extraction:undefined,error:"failure"}),done);
  const failed={...done,status:"failed" as const,extraction:undefined};
  const reading=keepPartOutcome(failed,{id:"p0",status:"reading",reserve:500_000,paid:0,unknown:0});
  const retried=keepPartOutcome(reading,{...done,paid:15_000});
  assert.equal(retried.paid,27_500);assert.equal(retried.status,"done");assert.strictEqual(retried.extraction,done.extraction);
});
test("reload keeps successful receipts and discloses the ceiling for an interrupted page without resuming automatically",()=>{
  const recovered=recoverPartOutcomes({p0:done,p1:{id:"p1",status:"reading",reserve:500_000,paid:0,unknown:0}});
  assert.strictEqual(recovered.p0,done);assert.equal(recovered.p1.status,"failed");assert.equal(recovered.p1.unknown,500_000);
  assert.equal(recoverPartOutcomes(recovered).p1.unknown,500_000);
});
test("office statuses always include an action; money is cents and a maximum rounds upwards",()=>{
  assert.match(importStatus("reading"),/იკითხება, დაელოდეთ/);assert.match(importStatus("review"),/მზადაა, შეამოწმეთ/);
  assert.match(importStatus("review",1),/ერთი ნაწილი ვერ წაიკითხა.*ცალკე/);
  assert.doesNotMatch(importStatus("review",1,false),/მზადაა/);
  assert.equal(dollars(8_630_000),"$8.63");assert.equal(dollars(101_001,true),"$0.11");assert.equal(dollars(101_001),"$0.10");assert.equal(dollars(0),"$0.00");
  assert.equal(elapsedLabel(132_999),"2:12");
});
