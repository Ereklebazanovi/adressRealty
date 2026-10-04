import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyExtraction,emptyUsage,type PackagePart} from "../lib/ai-import";
import {runApprovedPackage,type PackageEstimate,type ReadResult} from "../lib/ai-import-flow";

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
  await assert.rejects(()=>runApprovedPackage(estimate,parts,files,{
    read:async()=>{calls++;if(calls===2)throw new Error("Disconnected");return receipt("first-done","p0");},
    quote:async()=>{throw new Error("Must not compare incomplete steps");},begin:async()=>{throw new Error("Must not begin");},
  },()=>{},(paid,unknown)=>costs.push([paid,unknown])),/Disconnected/);
  assert.equal(calls,2);assert.deepEqual(costs.at(-1),[1000,100_000]);
});
test("a final quote exceeding the package allowance stops before any final paid call",async()=>{
  let reads=0,begins=0;
  await assert.rejects(()=>runApprovedPackage(estimate,parts,files,{
    read:async()=>{reads++;return receipt("done","part");},
    quote:async()=>({ticket:"too-big",reserve:estimate.reconciliation+1,maxOutput:8000,input:1000}),
    begin:async()=>{begins++;throw new Error("Must not begin");},
  },()=>{},()=>{}));
  assert.equal(reads,3);assert.equal(begins,0);
});
