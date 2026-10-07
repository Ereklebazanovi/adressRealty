import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import sharp from "sharp";

// One fresh attempt explicitly approved at $0.70 cumulative, including the
// previous $0.210609 across both receipts. Production request builders, model
// settings, allowances and caching remain untouched. The production stores
// run against the existing isolated broker REST fixture; Anthropic Files,
// counting/generation and registered Cloudinary originals/derivatives are real.
// A durable attempt flag refuses a second paid run, including after a crash.
// Usage is persisted before the next call. Complete signed checkpoints stay
// in one ignored private local file, never in logs or committed receipts.
// There is no resume entry point, and the earlier receipt stays unchanged.
const CAP = 700_000;
const EXECUTE = process.argv.includes("--execute-approved-25cde2c");
const attemptPath = "artifacts/qa/stage-2e-paid-smoke-25cde2c-attempt.json";
const resultPath = "artifacts/qa/stage-2e-paid-smoke-25cde2c-result.json";
const outputPath = "artifacts/qa/stage-2e-paid-smoke-25cde2c.txt";
const privatePath = "artifacts/qa/stage-2e-paid-smoke-25cde2c-private-checkpoint.json";
const previous = ["artifacts/qa/stage-2e-paid-smoke-result.json", "artifacts/qa/stage-2e-paid-smoke-070-result.json"].map(path => JSON.parse(readFileSync(path, "utf8")));
const PRIOR_ACTUAL = previous.reduce((sum, receipt) => sum + receipt.actualMicroUsd, 0);
assert.equal(PRIOR_ACTUAL, 210_609); assert.equal(previous.reduce((sum, receipt) => sum + receipt.paidCalls, 0), 4);
if (EXECUTE && existsSync(attemptPath)) throw new Error("A smoke attempt already exists. Never repeat or resume paid inference automatically.");
const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
for (const line of env.split(/\r?\n/)) {
  const m = line.match(/^(ANTHROPIC_API_KEY|NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME|CLOUDINARY_API_KEY|CLOUDINARY_API_SECRET)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, "");
}
for (const k of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${k}`] = "cut-test";
const { AssistantCutStore } = await import("../../lib/assistant/cut-store.ts");
const { mockAssistantRest } = await import("../../tests/helpers/assistant-rest.ts");
const { hash, reservation, pictureCheckReservation } = await import("../../lib/assistant/budget.ts");
const { requestFor, sdkModel } = await import("../../lib/assistant/model.ts");
const { sourceBlocks, parseSource, stageSource, sdkFiles, cleanupFiles } = await import("../../lib/assistant/files.ts");
const { runTurn } = await import("../../lib/assistant/turn.ts");
const { runPictureCheck } = await import("../../lib/assistant/picture-check.ts");
const { pictureCheckRequest, pictureCheckOutputTokens } = await import("../../lib/assistant/picture-check-request.ts");
assert.equal(pictureCheckOutputTokens(3), 3600); assert.equal(pictureCheckOutputTokens(40), 10000);
const { cutAssets } = await import("../../lib/assistant/cut-assets.ts");
const { cutGeometry } = await import("../../lib/assistant-cuts.ts");
const { usageMicroUsd } = await import("../../lib/ai-import.ts");
const { smokeQuote, assertSmokeBudget } = await import("./smoke-budget.mjs");
const network = globalThis.fetch, net = mockAssistantRest(), brokerFetch = globalThis.fetch;
const providerFetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  assert.ok(["api.anthropic.com", "api.cloudinary.com", "res.cloudinary.com"].includes(url.hostname), "Unexpected live host");
  return network(input, init);
};
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "firestore.googleapis.com") {
    assert.ok(url.pathname.startsWith("/v1/projects/cut-test/"), "Live Firestore must never be written by this fixture");
    return brokerFetch(input, init);
  }
  return providerFetch(input, init);
};
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 240_000, fetch: providerFetch });
const sdk = sdkModel(client), files = sdkFiles(client), assets = cutAssets();
const store = new AssistantCutStore("qa-stage-2e-smoke", "isolated-broker-token");
const lines = [], record = { productionCommit: "25cde2c", capMicroUsd: CAP, priorActualMicroUsd: PRIOR_ACTUAL, cumulativeActualMicroUsd: PRIOR_ACTUAL, preparedOnly: !EXECUTE, startedAt: new Date().toISOString(), paidCalls: 0, actualMicroUsd: 0, receipts: [], estimates: [], cuts: [], verdicts: [], recuts: [], cleanup: [], status: "preflight" };
const log = line => { lines.push(line); console.log(line); if (EXECUTE) writeFileSync(outputPath, lines.join("\n") + "\n"); };
const persist = () => { record.cumulativeActualMicroUsd = PRIOR_ACTUAL + record.actualMicroUsd; if (EXECUTE) writeFileSync(resultPath, JSON.stringify(record, null, 2) + "\n"); };
let id, source, history = [], rawTurnMessages = [], lastResponse, pdfTask, pdfPage, phase = "cut", counted, bound = 0;
const persistPrivate = () => { if (EXECUTE) writeFileSync(privatePath, JSON.stringify({ id, source, history, rawTurnMessages, lastResponse, documents: [...net.docs] }) + "\n"); };
const attemptedAssets = [];
const cost = usage => Math.ceil(usageMicroUsd({ ...usage, cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0, cache_read_input_tokens: usage.cache_read_input_tokens ?? 0 }));
async function render(box) {
  const base = pdfPage.getViewport({ scale: 1 }), g = cutGeometry(base.width, base.height, box, "drawing"), canvas = createCanvas(g.width, g.height);
  await pdfPage.render({ canvas, canvasContext: canvas.getContext("2d"), viewport: pdfPage.getViewport({ scale: g.scale }), transform: [1,0,0,1,-g.left,-g.top], background: "rgb(255,255,255)" }).promise;
  return canvas.toBuffer("image/jpeg", 92);
}
const model = {
  count: async (request, signal) => {
    const tokens = await sdk.count(request, signal), ledger = (await store.getLedger(id)).value;
    const q = smokeQuote(phase, ledger, request, rawTurnMessages, tokens, Date.now());
    // The outer smoke gate also prices all fresh cutting input as a possible
    // 1-hour write. It changes no production request/ledger allowance.
    bound = q.upperBound;
    assert.equal(request.max_tokens, phase === "check" ? pictureCheckOutputTokens(3) : 16000);
    record.estimates.push({ phase, inputTokens: tokens, outputTokens: request.max_tokens, productionReserve: q.reserve, smokeUpperBound: bound }); persist();
    // Like production, settle one complete receipt before counting the next
    // request. Reserving both calls' full unused output at once would prevent
    // this explicitly approved attempt; every next call still reserves its
    // entire allowance and possible writes against the cumulative hard cap.
    try { assertSmokeBudget(CAP, PRIOR_ACTUAL, record.actualMicroUsd, bound); }
    catch (error) { log(`${phase} refused: prior + fresh actual $${(record.cumulativeActualMicroUsd/1e6).toFixed(6)} + next-call upper bound $${(bound/1e6).toFixed(6)} exceeds $0.70.`); throw error; }
    counted = structuredClone(request);
    log(`${phase} count: input ${tokens}; output allowance ${request.max_tokens}; production reservation $${(q.reserve/1e6).toFixed(6)}; smoke upper bound $${(bound/1e6).toFixed(6)}; cumulative actual so far $${(record.cumulativeActualMicroUsd/1e6).toFixed(6)}.`);
    return tokens;
  },
  final: async (request, signal) => {
    assert.deepEqual(request, counted, "Inference request must be the counted production request, unchanged");
    assert.ok(EXECUTE, "Preparation must not generate");
    record.paidCalls++; record.status = `${phase}-in-flight`; record.unknownUpperBound = bound; persist();
    writeFileSync(attemptPath, JSON.stringify({ startedAt: record.startedAt, paidCalls: record.paidCalls, phase, state: "started" }) + "\n");
    log(`${phase}: sending unchanged production request (paid call ${record.paidCalls}).`);
    const response = await sdk.final(request, signal), actual = cost(response.usage); lastResponse = response;
    record.actualMicroUsd += actual; delete record.unknownUpperBound;
    record.receipts.push({ phase, usage: response.usage, actualMicroUsd: actual, stopReason: response.stop_reason, tools: response.content.filter(b => b.type === "tool_use").map(t => t.name) }); persist(); persistPrivate();
    log(`${phase} usage: ${JSON.stringify(response.usage)}; actual cost $${(actual/1e6).toFixed(6)}; stop ${response.stop_reason}.`);
    assertSmokeBudget(CAP, PRIOR_ACTUAL, record.actualMicroUsd, 0);
    return response;
  },
};
async function complete(cut) {
  assert.equal(cut.page, 1); assert.equal(cut.input.purpose, "drawing"); assert.ok(["401", "402", "403"].includes(cut.input.number));
  const bytes = await render(cut.input.box), label = `stage-2e-smoke-25cde2c-${cut.input.number}-${cut.recutOf ? "recut" : "original"}.jpg`;
  writeFileSync(`artifacts/qa/${label}`, bytes);
  const stored = await store.drafts.getOwn(id), signed = await store.ticketCut(id, cut.id, stored.updateTime, assets);
  assert.ok(signed.ticket && !signed.found); const ticket = signed.ticket;
  attemptedAssets.push(cut);
  const form = new FormData(); form.append("file", new Blob([bytes], { type: "image/jpeg" }), label);
  for (const [k,v] of Object.entries({ api_key: ticket.apiKey, timestamp: ticket.timestamp, signature: ticket.signature, type: ticket.deliveryType, public_id: ticket.publicId, overwrite: "false", format: ticket.format })) form.append(k,String(v));
  const uploaded = await providerFetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/image/upload`, { method: "POST", body: form });
  assert.equal(uploaded.status,200,"Cloudinary chosen JPEG upload"); const body = await uploaded.json();
  const done = await store.finishCut(id,cut.id,stored.updateTime,history,{upload:{public_id:body.public_id,version:body.version,signature:body.signature}},assets);
  history = done.messages; const applied = done.cuts.find(c=>c.id===cut.id); assert.equal(applied.status,"applied");
  const safe = { number:cut.input.number, sourcePage:cut.page, box:cut.input.box, file:label, cutId:cut.id };
  (cut.recutOf ? record.recuts : record.cuts).push(safe); persist(); persistPrivate();
  log(`${cut.input.number}: ${cut.recutOf ? "code-owned recut" : "original cut"} rendered/uploaded/verified/applied; number confirmation remains false.`);
}
try {
  if (EXECUTE) { writeFileSync(attemptPath,JSON.stringify({startedAt:record.startedAt,paidCalls:0,state:"preflight"})+"\n",{flag:"wx"}); persist(); }
  assert.equal(previous.flatMap(record => record.receipts).reduce((sum, receipt) => sum + cost(receipt.usage), 0), PRIOR_ACTUAL);
  log("Approved one fresh attempt on production 25cde2c: cumulative cap $0.70 including prior actual $0.210609; settings unchanged. Page 1 alone; drawings 401, 402, 403.");
  log("Count and fully reserve each next paid request against prior + fresh actual usage; settle before counting any continuation/check. Any failure stops without retry.");
  const created = await store.create({ slug:"stage-2e-paid-smoke", visibility:"public" }); id = created.stored.draft.id;
  const name="Cinema City Price List.pdf", original=await PDFDocument.load(readFileSync(`C:/Users/admin/Desktop/Cinema City/${name}`)), one=await PDFDocument.create();
  const [page]=await one.copyPages(original,[0]); one.addPage(page); const bytes=await one.save(); assert.equal(one.getPageCount(),1);
  const prepared=parseSource({id:"smoke-page-1",name,origin:"drop",kind:"pdf",mediaType:"application/pdf",data:Buffer.from(bytes).toString("base64"),page:1,rows:15,pdfPage:true});
  const digest=hash({name:prepared.name,kind:prepared.kind,data:prepared.data,page:prepared.page,photoUrl:"",pdfPage:true}), {data,...metadata}=prepared; void data;
  source={...metadata,id:hash({conversationId:id,part:prepared.id,digest}),partId:prepared.id,hash:digest,fileId:"file_preflight_placeholder",createdAt:Date.now()};
  pdfTask=getDocument({data:new Uint8Array(bytes),useSystemFonts:true,isEvalSupported:false}); pdfPage=await (await pdfTask.promise).getPage(1);
  const text="ამ გვერდიდან ამოჭერით მხოლოდ 401, 402 და 403 ბინების ნახაზები. თითოეულზე მთელი ბინა, დაბეჭდილი ნომერი და მიმთითებელი ხაზი სრულად უნდა ჩანდეს. სხვა მონაცემები არ შეცვალოთ. ნომრები ოფისმა ცალკე უნდა დაადასტუროს.";
  const initial=requestFor([{role:"user",content:[...sourceBlocks([source]),{type:"text",text}]}]);
  assert.equal(initial.max_tokens,16000); assert.equal(initial.tools.length,14); assert.deepEqual(initial.output_config,{effort:"medium"});
  const tokens=await sdk.count(initial,AbortSignal.timeout(60000)), ledger=(await store.getLedger(id)).value, q=reservation(ledger,initial.messages,tokens,15,Date.now());
  const cutUpper=q.reserve+Math.ceil(tokens*1.15)*4;
  const boxes=[{x:.371,y:.367,width:.190,height:.170},{x:.370,y:.210,width:.196,height:.235},{x:.555,y:.115,width:.063,height:.315}], probeImages=new Map();
  const probes=await Promise.all(boxes.map(async(box,i)=>{
    const cutId=String(i+1).repeat(64); probeImages.set(cutId,await sharp(await render(box)).resize({width:768,height:768,fit:"inside",withoutEnlargement:true}).jpeg().toBuffer());
    return {id:cutId,sourceId:source.id,sourcePartId:source.partId,name,page:1,input:{source_id:source.id,box,purpose:"drawing",block:"",number:String(401+i),printed_label:String(401+i),areaSqm:[56.1,77.2,39.5][i]}};
  }));
  const probe=await pictureCheckRequest(probes,[source],created.stored.draft,{reviewImage:async cut=>({type:"image",source:{type:"base64",media_type:"image/jpeg",data:probeImages.get(cut.id).toString("base64")}})},AbortSignal.timeout(30000));
  const checkTokens=await sdk.count(probe,AbortSignal.timeout(60000)), checkQuote=pictureCheckReservation(ledger,checkTokens,probe.max_tokens);
  const preflight = assertSmokeBudget(CAP,PRIOR_ACTUAL,0,cutUpper);
  record.preflight={cutInputTokens:tokens,cutOutputTokens:initial.max_tokens,cutProductionReserve:q.reserve,cutUpperBound:cutUpper,representativeCheckInputTokens:checkTokens,checkOutputTokens:probe.max_tokens,representativeCheckReserve:checkQuote.reserve,nextCallUpperBound:preflight.projected,potentialCombinedUpperBound:preflight.projected+checkQuote.reserve}; persist();
  log(`Preflight: cutting upper bound including possible 1-hour writes $${(cutUpper/1e6).toFixed(6)}; representative three-picture check with ${probe.max_tokens} output tokens $${(checkQuote.reserve/1e6).toFixed(6)}; prior + first-call upper bound $${(preflight.projected/1e6).toFixed(6)} <= $0.70.`);
  log(`Both full allowances together would total $${((preflight.projected+checkQuote.reserve)/1e6).toFixed(6)}; the check can run only if earlier actual usage leaves room for its full newly counted reservation.`);
  if (!EXECUTE) {log("Preparation complete; paid calls 0, uploads 0. Execution requires --execute-approved-25cde2c and a fresh attempt flag.");}
  else {
    source=await stageSource(store,files,id,prepared,"public"); persistPrivate(); log("One page staged through the real Files API (24-hour expiry).");
    let checkpoint;
    for (let step=0;step<3;step++) {
      const stored=await store.drafts.getOwn(id), events=[];
      rawTurnMessages=structuredClone(history);
      if (!step) rawTurnMessages.push({role:"user",content:[...sourceBlocks([source]),{type:"text",text}]});
      await runTurn({id,updateTime:stored.updateTime,history,text:step?"":text,sourceIds:step?[]:[source.id],continuation:step>0,nonce:`smoke-${step}`},store,model,e=>events.push(e),AbortSignal.timeout(240000));
      checkpoint=events.find(e=>e.type==="checkpoint"); assert.ok(checkpoint,"A complete paid checkpoint is required; no retry"); history=checkpoint.messages; persistPrivate();
      if (checkpoint.cuts?.length || !checkpoint.continue) break;
      log("Normal proposal-tool continuation requested; it will be freshly counted against the same total cap.");
    }
    assert.equal(checkpoint.cuts?.length,3,"Smoke must produce exactly the three requested cuts");
    assert.deepEqual(checkpoint.cuts.map(c=>c.input.number).sort(),["401","402","403"]);
    for(const cut of checkpoint.cuts) await complete(cut);
    phase="check"; const stored=await store.drafts.getOwn(id);
    const checked=await runPictureCheck({id,updateTime:stored.updateTime,turnKey:checkpoint.cuts[0].turnKey,history,manual:false},store,model,AbortSignal.timeout(240000),assets);
    history=checked.messages; persistPrivate(); record.checkFailed=checked.failed; record.checkReply=checked.reply;
    record.verdicts=checkpoint.cuts.map(c=>{const saved=checked.cuts.find(x=>x.id===c.id);return {number:c.input.number,...saved.review};}); persist();
    for(const verdict of record.verdicts) log(`Verdict ${verdict.number}: ${verdict.verdict??"unchecked"}; ${verdict.reason??checked.reply}`);
    assert.equal(checked.failed,false,"A failed check is not retried");
    for(const recut of checked.cuts.filter(c=>c.recutOf&&c.status==="pending")) await complete(recut);
    const final=await store.snapshot(id); assert.equal(final.ledger.spent,record.actualMicroUsd); assert.equal(final.ledger.calls,record.paidCalls);
    assert.ok(final.stored.draft.drawingConfirmations.every(f=>!f.confirmed));
    record.status="passed"; persist(); log(`Smoke passed: ${record.paidCalls} fresh real paid calls; fresh actual $${(record.actualMicroUsd/1e6).toFixed(6)}; cumulative actual $${(record.cumulativeActualMicroUsd/1e6).toFixed(6)}; recuts ${record.recuts.length}; no recut was checked again.`);
  }
} catch(error) {
  record.status="failed"; record.failure=String(error instanceof Error?error.message:"Smoke failed").slice(0,500); persist();
  log(`Smoke stopped: ${record.failure}; fresh actual known $${(record.actualMicroUsd/1e6).toFixed(6)}; cumulative actual known $${(record.cumulativeActualMicroUsd/1e6).toFixed(6)}; fresh paid calls ${record.paidCalls}; no retry.`); process.exitCode=1;
} finally {
  for(const cut of attemptedAssets) {
    try {await assets.delete(cut); assert.equal(await assets.find(cut),null); record.cleanup.push({kind:"cut",cutId:cut.id,deleted:true});}
    catch {record.cleanup.push({kind:"cut",cutId:cut.id,deleted:false});process.exitCode=1;}
  }
  if (EXECUTE && id) {
    const clean=await cleanupFiles(store,files,{conversationId:id}).catch(()=>({removed:[],failed:["fixture-page"]}));
    record.cleanup.push({kind:"source",removed:clean.removed.length,failed:clean.failed.length}); if(clean.failed.length)process.exitCode=1;
  }
  if(pdfTask)await pdfTask.destroy(); net.restore(); persist();
  if(EXECUTE)log(`Cleanup: ${record.cleanup.filter(c=>c.kind==="cut"&&c.deleted).length}/${attemptedAssets.length} uploaded originals/derivatives deleted; source-file failures ${record.cleanup.find(c=>c.kind==="source")?.failed??0}. No live Firestore writes, publication, deployment or push.`);
}
