import {test} from "node:test";
import assert from "node:assert/strict";
import {AI_PACKAGE_CAP_USD,planPackageRuns} from "../lib/ai-import-plan";
import {AI_IMPORT_CAP_USD,AI_MAX_PARTS,maxCostMicroUsd} from "../lib/ai-import";

test("consecutive batches respect each $3 cap and reserve one comparison across ALL outputs",()=>{
  const quotes=[1_500_000,1_500_000,800_000,2_300_000,600_000].map(reserve=>({reserve,maxOutput:8000}));
  const plan=planPackageRuns(quotes);
  assert.deepEqual(plan.runs.map(r=>r.indices),[[0,1],[2],[3,4]]);
  assert.ok(plan.runs.every(r=>r.ceiling<=AI_IMPORT_CAP_USD*1e6));
  assert.equal(plan.reconciliation,maxCostMicroUsd(5*8000+6000,8000));
  assert.equal(plan.ceiling,quotes.reduce((n,q)=>n+q.reserve,0)+plan.reconciliation);
  assert.equal(plan.steps,4);
});
test("package ceiling accepts exactly $10, rejects above it, and points to page selection",()=>{
  assert.equal(AI_PACKAGE_CAP_USD,10);
  const reconciliation=maxCostMicroUsd(4*1000+6000,8000);
  const reserves=[2_500_000,2_500_000,2_500_000,10_000_000-7_500_000-reconciliation];
  assert.equal(planPackageRuns(reserves.map(reserve=>({reserve,maxOutput:1000}))).ceiling,10_000_000);
  assert.throws(()=>planPackageRuns(reserves.map((reserve,i)=>({reserve:reserve+(i===3?1:0),maxOutput:1000}))),/\$10.*გვერდ/);
});
test("one expensive part or oversized reconciliation cannot evade the per-run guard",()=>{
  assert.throws(()=>planPackageRuns([{reserve:3_000_001,maxOutput:8000}]),/\$3/);
  assert.throws(()=>planPackageRuns(Array.from({length:40},()=>({reserve:10_000,maxOutput:16000}))),/\$3/);
  assert.throws(()=>planPackageRuns([]));
  assert.throws(()=>planPackageRuns([{reserve:NaN,maxOutput:1000}]));
});
test("each step also respects the part limit without discarding or reordering selected pages",()=>{
  const quotes=Array.from({length:AI_MAX_PARTS+1},()=>({reserve:1000,maxOutput:1000}));
  const plan=planPackageRuns(quotes);
  assert.deepEqual(plan.runs.map(r=>r.indices.length),[AI_MAX_PARTS,1]);
  assert.deepEqual(plan.runs.flatMap(r=>r.indices),quotes.map((_,i)=>i));
});

test("resuming a package reserves reconciliation input from earlier paid reads too",()=>{
  const quotes=[{reserve:500_000,maxOutput:32768}],newOnly=planPackageRuns(quotes),withEarlier=planPackageRuns(quotes,20_000);
  assert.equal(withEarlier.reconciliation,maxCostMicroUsd(32768+20_000+6000,8000));
  assert.ok(withEarlier.ceiling>newOnly.ceiling);assert.throws(()=>planPackageRuns(quotes,-1));
});
