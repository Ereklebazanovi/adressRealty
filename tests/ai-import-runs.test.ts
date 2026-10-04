import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyExtraction,maxCostMicroUsd} from "../lib/ai-import";
import {authoriseCall,beginPackage,beginReconcileRun,beginRun,hashPayload,nextRun,readTicket,signTicket,type Quote,type RunTicket} from "../lib/ai-import-server";

process.env.ANTHROPIC_API_KEY="offline-test-key-not-a-credential";
const payload={extractions:[emptyExtraction()],files:[{id:"f",name:"file.pdf"}]};
const quote=(kind:Quote["kind"],nonce:string,reserve=100_000):Quote=>({uid:"broker",nonce,hash:hashPayload(payload),input:1000,maxOutput:8000,reserve,kind,files:payload.files,expires:Date.now()+60_000});

test("a reconcile-only run is signed from its own quote, bounded by $3, payload and broker, and consumed once",()=>{
  const q=quote("reconcile","final"),token=signTicket(q),run=beginReconcileRun("broker",token);
  assert.equal(run.ceiling,q.reserve);assert.equal(run.reconciliation,0);
  const authorised=authoriseCall("broker",payload,token,run.ticket);
  assert.equal(authorised.run.kind,"reconcile");
  assert.throws(()=>authoriseCall("other",payload,token,run.ticket));
  assert.throws(()=>authoriseCall("broker",{...payload,files:[]},token,run.ticket));
  assert.throws(()=>authoriseCall("broker",payload,signTicket(quote("extract","other")),run.ticket));
  assert.throws(()=>authoriseCall("broker",payload,signTicket(quote("reconcile","other")),run.ticket));
  assert.throws(()=>authoriseCall("broker",payload,token,nextRun(authorised.run,q,1000)));
  assert.throws(()=>beginReconcileRun("broker",signTicket(quote("reconcile","big",3_000_001))),/\$3/);
  assert.throws(()=>beginReconcileRun("broker",signTicket(quote("extract","wrong"))));
  assert.equal(readTicket<RunTicket>(beginRun("broker",[token]).ticket,"broker").kind,"reconcile");
});
test("package approval binds completed extraction steps and the final comparison ceiling",()=>{
  const quotes=Array.from({length:3},(_,i)=>quote("extract",`p${i}`,1_600_000));
  const plan=beginPackage("broker",quotes.map(signTicket));
  assert.deepEqual(plan.runs.map(r=>r.indices),[[0],[1],[2]]);assert.equal(plan.steps,4);
  assert.equal(plan.ceiling,4_800_000+maxCostMicroUsd(3*8000+6000,8000));
  const completed=plan.runs.map((r,i)=>nextRun(readTicket<RunTicket>(r.ticket,"broker"),quotes[i],10_000));
  const final=signTicket(quote("reconcile","final",plan.reconciliation));
  const approved=beginReconcileRun("broker",final,plan.ticket,completed);
  assert.equal(authoriseCall("broker",payload,final,approved.ticket).run.kind,"reconcile");
  assert.throws(()=>beginReconcileRun("broker",final,plan.ticket,completed.slice(1)));
  assert.throws(()=>beginReconcileRun("broker",final,plan.ticket,completed.toReversed()));
  assert.throws(()=>beginReconcileRun("broker",final,plan.ticket,plan.runs.map(r=>r.ticket)));
  assert.throws(()=>beginReconcileRun("broker",final,plan.ticket,[completed[0],completed[0],completed[2]]));
  assert.throws(()=>beginReconcileRun("broker",signTicket(quote("reconcile","changed",plan.reconciliation+1)),plan.ticket,completed));
  assert.throws(()=>authoriseCall("broker",payload,final,completed[2]));
  assert.throws(()=>beginPackage("other",quotes.map(signTicket)));
  assert.throws(()=>beginPackage("broker",[signTicket(quotes[0]),signTicket(quotes[0])]));
  assert.throws(()=>beginPackage("broker",Array.from({length:4},(_,i)=>signTicket(quote("extract",`expensive${i}`,2_500_000)))),/\$10/);
});
