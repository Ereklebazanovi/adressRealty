import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAiExtraction, proposedFacts, resolveAiBoard, usageMicroUsd, maxCostMicroUsd, AI_IMPORT_CAP_USD, type AiExtraction, type PackagePart } from "../lib/ai-import";
import { authoriseCall, beginRun, hashPayload, messageResult, nextRun, readTicket, requestFor, signTicket, type Quote, type RunTicket } from "../lib/ai-import-server";
import { completeBoard, reviewBoard, validateProposedBoard } from "../lib/availability-import";
import { layoutMatchFor } from "../lib/layout-images";
import type { Message } from "@anthropic-ai/sdk/resources/messages";

// Only anonymised source records. Every SDK response is recorded or mocked;
// neither this suite nor npm test can reach a paid endpoint.
const fixture = JSON.parse(readFileSync(new URL("./fixtures/ai-import/messy-extractions.json",import.meta.url),"utf8"));
const files = [{id:"scan",name:"scan.pdf"},{id:"phone",name:"phone.jpg"},{id:"brochure",name:"brochure.pdf"},{id:"drawing",name:"drawing.png"},{id:"area",name:"32.png"}];
const extraction = () => parseAiExtraction(structuredClone(fixture),files);
process.env.ANTHROPIC_API_KEY = "offline-test-key-not-a-credential";
const part: PackagePart = {id:"p1",fileId:"scan",name:"scan.pdf",kind:"text",mediaType:"text/plain",data:"table",page:0,rows:2};
const quote = (override: Partial<Quote> = {}): Quote => ({uid:"broker",nonce:"n1",hash:hashPayload(part),input:1000,maxOutput:1000,reserve:maxCostMicroUsd(1000,1000),kind:"extract",files:[files[0]],expires:Date.now()+60000,...override});

test("all extracted apartments go through the ordinary strict parser, with original sources",()=>{
  const e=extraction(); assert.equal(e.issues.length,0); assert.equal(e.units.length,2); assert.equal(e.units[0].number,"7-02"); assert.equal(e.units[1].number,"008");
  const bad=structuredClone(fixture);bad.units[0].areaSqm=-52;bad.units[1].source.file="invented.pdf";
  const parsed=parseAiExtraction(bad,files);assert.equal(parsed.units.length,0);assert.equal(parsed.issues.length,2);
  const rounded=structuredClone(fixture);rounded.units[0].priceUsd=99.8;
  const cents=parseAiExtraction(rounded,files);assert.equal(cents.units.length,2);assert.equal(cents.units[0].priceUsd,100);
});
test("multiple prices and blank statuses are questions once, never guessed away",()=>{
  const e=extraction();e.units.push({...e.units[0],number:"7-03"});
  const initial=resolveAiBoard(e);assert.equal(initial.questions.length,2);
  const answers=Object.fromEntries(initial.questions.map(q=>[q.id,q.id==="blank-status"?"sold":"Full payment"]));
  const reviewed=resolveAiBoard(e,answers);assert.equal(reviewed.questions.length,0);
  assert.equal(reviewed.board.units[0].priceUsd,99560);assert.equal(reviewed.board.units[0].status,"sold");assert.ok(validateProposedBoard(reviewed.board.units));
});
test("two files disagree: choose a source once across apartments",()=>{
  const e=extraction();e.units[0].blankStatus=false;e.units[0].priceOptions=[];
  e.units.push({...e.units[0],priceUsd:120000,source:{file:"phone.jpg",sheet:"",page:1,row:0}});
  const q=resolveAiBoard(e).questions[0];assert.match(q.id,/conflict/);assert.equal(q.options.length,2);
  const r=resolveAiBoard(e,{[q.id]:"phone.jpg"});assert.equal(r.board.units[0].priceUsd,120000);
});
test("a model-worded blank-status question does not repeat the ordinary decision",()=>{
  const e=extraction();
  e.questions.push({id:"model-blank",prompt:"ცარიელი სტატუსი რას ნიშნავს?",field:"status",identities:[],options:[{label:"თავისუფალი",value:"available"},{label:"გაყიდული",value:"sold"}]});
  assert.equal(resolveAiBoard(e).questions.filter(q=>q.field==="status").length,1);
  assert.equal(resolveAiBoard(e,{"blank-status":"available"}).questions.filter(q=>q.field==="status").length,0);
});
test("a filename or matching area cannot add apartment numbers to a drawing",()=>{
  const raw=structuredClone(fixture);raw.drawings[1].printedNumbers=["008"];raw.drawings[1].evidence="32 m2";
  const e=parseAiExtraction(raw,files);assert.deepEqual(e.drawings[1].printedNumbers,[]);assert.ok(e.issues.some(i=>i.message.includes("ნომერი")));
  const unit=e.units[1],draw=e.drawings[1];
  assert.equal(layoutMatchFor(unit,[{image:"https://example.test/drawing",areaSqm:draw.areaSqm,block:draw.block,number:draw.printedNumbers.join(", ")}])?.exact,false);
  assert.equal(layoutMatchFor(e.units[0],[{image:"https://example.test/drawing",areaSqm:52.4,block:"A",number:e.drawings[0].printedNumbers.join(", ")}])?.exact,true);
});
test("project facts use the site's parser, invalid and invented fields are rejected",()=>{
  const e=extraction(),issues=[] as AiExtraction["issues"];
  const facts=proposedFacts(e.facts,issues);assert.equal(facts.name,"Example Residence");assert.equal(facts.floors,18);assert.equal(issues.length,0);
  const bad=proposedFacts([{...e.facts[0],field:"floors",value:"-10"},{...e.facts[0],field:"amenities",value:'["invented"]'},{...e.facts[0],field:"paymentTerms",value:"free"}],issues);
  assert.deepEqual(bad,{});assert.equal(issues.length,3);
});
test("usage accounts exactly for fresh input, output/thinking, cache writes and reads",()=>{
  assert.equal(usageMicroUsd({input_tokens:1000,output_tokens:500,cache_creation_input_tokens:2000,cache_read_input_tokens:3000}),24600);
  assert.equal(usageMicroUsd({input_tokens:0,output_tokens:0,cache_creation_input_tokens:0,cache_read_input_tokens:1}),0.2);
  assert.ok(maxCostMicroUsd(1000,500)>14500);
});
test("run cap includes extraction AND conservative reconciliation output",()=>{
  const run=beginRun("broker",[signTicket(quote())]);assert.ok(run.ceiling<AI_IMPORT_CAP_USD*1e6);
  assert.throws(()=>beginRun("broker",[signTicket(quote({reserve:2900000}))]),/\$3/);
  assert.throws(()=>beginRun("broker",[signTicket(quote()),signTicket(quote())]));
});
test("a signed approval binds broker, payload, expiry and budget chain",()=>{
  const q=signTicket(quote()),r=beginRun("broker",[q]).ticket;
  assert.throws(()=>authoriseCall("other",part,q,r));assert.throws(()=>authoriseCall("broker",{...part,data:"different"},q,r));
  assert.throws(()=>readTicket(signTicket(quote({expires:0})),"broker"));assert.throws(()=>readTicket(q+"tampered","broker"));
  const {run,quote:approved}=authoriseCall("broker",part,q,r);const next=nextRun(run,approved,10000);
  assert.equal(readTicket<RunTicket>(next,"broker").spent,10000);assert.throws(()=>authoriseCall("broker",part,q,next));
});
test("refused/truncated output is never a reviewable board but still reports paid usage",()=>{
  const base={content:[{type:"text",text:JSON.stringify(fixture)}],usage:{input_tokens:1000,output_tokens:50,cache_creation_input_tokens:0,cache_read_input_tokens:0}};
  for(const stop_reason of ["refusal","max_tokens","pause_turn"]) {
    const r=messageResult({...base,stop_reason} as Message,files);assert.ok(r.error);assert.equal(r.extraction,undefined);assert.equal(r.cost,5000);
  }
  assert.equal(messageResult({...base,stop_reason:"end_turn"} as Message,files).extraction?.units.length,2);
});
test("every SDK request uses structured output, correct effort, cached stable prompt, and no prefill",()=>{
  const p=requestFor(part,"extract",4096);assert.equal(p.model,"claude-opus-5-5");assert.equal(p.output_config?.effort,"low");assert.equal(p.output_config?.format?.type,"json_schema");assert.equal(p.messages.length,1);assert.equal(p.messages[0].role,"user");assert.equal(p.tool_choice,undefined);assert.equal(p.thinking,undefined);
  assert.equal(requestFor({extractions:[],files},"reconcile").output_config?.effort,"high");
});
test("update review keeps or marks missing apartments sold, never deletes them",()=>{
  const units=resolveAiBoard(extraction()).board.units;
  const current=[{...units[0],priceUsd:90000},units[1]];const incoming=[{...units[0],priceUsd:110000}];
  const diff=reviewBoard(current,incoming);assert.equal(diff.changed.length,1);assert.equal(diff.missing.length,1);
  assert.equal(completeBoard(current,incoming,"keep")[1].status,"reserved");assert.equal(completeBoard(current,incoming,"sold")[1].status,"sold");
});
test("reader and route have no publication or board write path; review acknowledgement still gates writes",()=>{
  const route=readFileSync(new URL("../app/api/admin/ai-import/route.ts",import.meta.url),"utf8");
  assert.match(route,/verifyAdmin\(request\)/);assert.doesNotMatch(route,/saveBoard|publishProject|saveProject/);assert.doesNotMatch(readFileSync(new URL("../lib/ai-import-server.ts",import.meta.url),"utf8"),/console\./);
  const review=readFileSync(new URL("../components/admin/availability-import.tsx",import.meta.url),"utf8");assert.match(review,/!ack/);assert.match(review,/completeBoard\(file.basis/);
  const ui=readFileSync(new URL("../components/admin/package-import.tsx",import.meta.url),"utf8");assert.match(ui,/confirmed\[i\]/);assert.match(ui,/onApply=\{applyBoard\}/);assert.match(ui,/await onApply\(units,name,captured\)/);assert.doesNotMatch(ui,/ANTHROPIC_API_KEY/);
});
