import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyExtraction,emptyUsage,type PackagePart} from "../lib/ai-import";
import {retryPackagePart,runApprovedPackage,type PackageEstimate,type PartOutcome,type ReadResult} from "../lib/ai-import-flow";

const parts:PackagePart[]=Array.from({length:3},(_,i)=>({id:`p${i}`,fileId:`f${i}`,name:`file${i}.pdf`,kind:"pdf",mediaType:"application/pdf",data:"YQ==",page:1,rows:0}));
const files=parts.map(p=>({id:p.fileId,name:p.name}));
const estimate:PackageEstimate={ticket:"package",runs:[{indices:[0,1],ticket:"step1",ceiling:200_000},{indices:[2],ticket:"step2",ceiling:100_000}],reconciliation:200_000,ceiling:500_000,steps:3,quotes:parts.map((_,i)=>({ticket:`q${i}`,reserve:100_000,maxOutput:8000,input:1000}))};
const receipt=(run:string,marker:string):ReadResult=>({...{extraction:{...emptyExtraction(),missing:[marker]},usage:emptyUsage(),cost:1000},run});

test("one approval runs each step once and compares extractions from ALL steps in one separately authorised call",async()=>{
  const paid:Record<string,unknown>[]=[],counted:Record<string,unknown>[]=[],begun:Record<string,unknown>[]=[],progress:number[]=[],costs:number[]=[];
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async body=>{paid.push(body);return receipt(`${body.run}-next`,body.kind==="reconcile" ? "final" : (body.part as PackagePart).id);},
    quote:async body=>{counted.push(body);return {ticket:"final-quote",reserve:100_000,maxOutput:8000,input:1000};},
    begin:async body=>{begun.push(body);return {ticket:"final-run",ceiling:100_000};},
  },(step,steps)=>{assert.equal(steps,3);progress.push(step);},spent=>costs.push(spent));
  assert.deepEqual(progress,[1,1,2,3]);assert.equal(paid.length,4);assert.equal(counted.length,1);assert.equal(begun.length,1);
  assert.deepEqual((counted[0].extractions as ReadResult["extraction"][]).map(e=>e?.missing),[["p0"],["p1"],["p2"]]);
  assert.equal(begun[0].kind,"reconcile");assert.equal(begun[0].package,"package");assert.deepEqual(begun[0].completed,["step1-next-next","step2-next"]);
  assert.equal(paid[3].run,"final-run");assert.equal(paid[3].quote,"final-quote");assert.strictEqual(paid[3].extractions,counted[0].extractions);
  assert.equal(result.paid,4000);assert.equal(result.unknown,0);assert.deepEqual(costs,[1000,2000,3000,4000]);
});
test("a disconnected paid read stops without retry and reports its reserve alongside earlier receipts",async()=>{
  let calls=0;const costs:number[][]=[];
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async()=>{calls++;if(calls===2)throw new Error("Disconnected");return receipt("first-done","p0");},
    quote:async()=>{throw new Error("Must not compare incomplete steps");},begin:async()=>{throw new Error("Must not begin");},
  },()=>{},(paid,unknown)=>costs.push([paid,unknown]));
  assert.equal(calls,2);assert.deepEqual(costs.at(-1),[1000,100_000]);
  assert.equal(result.stopped,true);assert.equal(result.final,null);assert.deepEqual(result.extractions.map(e=>e.missing),[["p0"]]);
  assert.deepEqual(result.outcomes.map(r=>[r.id,r.status]),[["p0","done"],["p1","failed"]]);
  assert.equal(result.outcomes[1].unknown,100_000);assert.match(result.outcomes[1].error!,/კავშირი/);
});
test("a final quote exceeding the package allowance stops before any final paid call",async()=>{
  let reads=0,begins=0;
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async body=>{reads++;return receipt(`${body.run}-next`,"part");},
    quote:async()=>({ticket:"too-big",reserve:estimate.reconciliation+1,maxOutput:8000,input:1000}),
    begin:async()=>{begins++;throw new Error("Must not begin");},
  },()=>{},()=>{});
  assert.equal(reads,3);assert.equal(begins,0);
  assert.equal(result.extractions.length,3);assert.equal(result.paid,3000);assert.equal(result.final,null);assert.ok(result.comparisonError);
});

test("a named paid truncation keeps earlier receipts, continues other approved pages, and reconciles only successful evidence",async()=>{
  const saved:PartOutcome[]=[],calls:string[]=[],cached={...emptyExtraction(),missing:["older package"]};
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async body=>{
      if(body.kind==="reconcile")return receipt("final-done","comparison");
      const id=(body.part as PackagePart).id;calls.push(id);
      assert.equal(saved.at(-1)?.status,"reading");
      if(id==="p1")return {usage:emptyUsage(),cost:2500,run:`${body.run}-next`,error:"ამ გვერდის წაკითხვა ბოლომდე ვერ დასრულდა."};
      return receipt(`${body.run}-next`,id);
    },
    quote:async body=>{assert.deepEqual((body.extractions as typeof cached[]).map(e=>e.missing),[["older package"],["p0"],["p2"]]);return {ticket:"final",reserve:100_000,maxOutput:8000,input:1000};},
    begin:async()=>({ticket:"comparison",ceiling:100_000}),
  },()=>{},()=>{},async outcome=>{saved.push(outcome);await Promise.resolve();},[cached]);
  assert.deepEqual(calls,["p0","p1","p2"]);assert.equal(result.paid,5500);assert.equal(result.stopped,false);
  assert.deepEqual(result.outcomes.map(r=>[r.id,r.status]),[["p0","done"],["p1","failed"],["p2","done"]]);
  assert.deepEqual(saved.map(r=>r.status),["reading","done","reading","failed","reading","done"]);
  assert.strictEqual(result.extractions[0],cached);assert.ok(result.final);
});

test("a separate retry begins one extraction-only signed run and reads exactly that page once",async()=>{
  const calls:Record<string,unknown>[]=[],saved:PartOutcome[]=[],part=parts[1];
  const result=await retryPackagePart(part,estimate.quotes[1],{
    begin:async body=>{calls.push(body);return {ticket:"retry-run",ceiling:100_000};},
    read:async body=>{calls.push(body);return receipt("retry-next","retried");},
    quote:async()=>{throw new Error("Retry must use its separately approved quote");},
  },async r=>{saved.push(r);});
  assert.equal(calls.length,2);assert.deepEqual(calls[0],{action:"begin",kind:"extract",quotes:["q1"]});
  assert.strictEqual(calls[1].part,part);assert.equal(calls[1].run,"retry-run");assert.equal(result.id,"p1");assert.equal(result.status,"done");
  assert.deepEqual(saved.map(r=>r.status),["reading","done"]);
  await assert.rejects(()=>retryPackagePart(part,{...estimate.quotes[1],reserve:3_000_001},{begin:async()=>{throw new Error("Not allowed");},read:async()=>{throw new Error("Not allowed");},quote:async()=>{throw new Error("Not allowed");}}),/\$3/);
});

test("a failed validation retains strictly parsed partial evidence as well as earlier successful pages",async()=>{
  const partial={...emptyExtraction(),missing:["verified rows from failed page"]};
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async body=>body.kind==="reconcile" ? receipt("compared","final") : (body.part as PackagePart).id==="p1" ? {extraction:partial,usage:emptyUsage(),cost:1000,run:`${body.run}-next`,error:"გვერდის რაოდენობა ვერ დადასტურდა."} : receipt(`${body.run}-next`,(body.part as PackagePart).id),
    quote:async body=>{assert.equal((body.extractions as unknown[]).length,3);return {ticket:"final",reserve:100_000,maxOutput:8000,input:1000};},begin:async()=>({ticket:"compare",ceiling:100_000}),
  },()=>{},()=>{});
  assert.equal(result.outcomes[1].status,"failed");assert.strictEqual(result.outcomes[1].extraction,partial);assert.strictEqual(result.extractions[1],partial);assert.equal(result.paid,4000);
});

test("checkpoint failure stops before any later paid read and keeps the successful receipt in memory",async()=>{
  let calls=0;
  const result=await runApprovedPackage(estimate,parts,files,{
    read:async()=>{calls++;return receipt("next","paid");},quote:async()=>{throw new Error("No comparison");},begin:async()=>{throw new Error("No comparison");},
  },()=>{},()=>{},async r=>{if(r.status==="done")throw new Error("Disk full");});
  assert.equal(calls,1);assert.equal(result.paid,1000);assert.equal(result.extractions.length,1);assert.equal(result.outcomes[0].status,"done");
});
