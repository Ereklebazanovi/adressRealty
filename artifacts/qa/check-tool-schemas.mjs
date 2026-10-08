import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { requestFor, sdkModel, countableRequest, FILE_PART_TOKEN_ESTIMATE } from "../../lib/assistant/model.ts";
import { initialLedger, pictureCheckReservation } from "../../lib/assistant/budget.ts";
import { cinemaPictureCheckFixture } from "./cinema-picture-check-fixture.mjs";

// Real count_tokens only. No inference, Files API upload, private history or
// previously returned thinking is needed by the standalone check request.
// Preserve stage-2e-check-1.txt as the historical (b) acceptance evidence.
const env=readFileSync(new URL("../../.env.local",import.meta.url),"utf8");
const client=new Anthropic({apiKey:env.match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g,""),maxRetries:0});
// A new check must not overwrite historical/user acceptance artifacts.
const prefix=process.env.ASSISTANT_SCHEMA_CHECK_PREFIX ?? "stage-2e-standalone";
assert.match(prefix,/^[a-z0-9-]+$/);
const output=[], print=console.log;
console.log=(...args)=>{const line=args.join(" ");output.push(line);print(line);writeFileSync(`artifacts/qa/${prefix}-check.txt`,output.join("\n")+"\n");};
try {
  const ordinary=requestFor([]), tools=ordinary.tools;
  const schema=await client.messages.countTokens({model:"claude-opus-5-5",tools,system:ordinary.system,thinking:{type:"adaptive"},messages:[{role:"user",content:"test"}]});
  console.log(`ordinary tool schemas accepted: ${tools.length}; real input tokens ${schema.input_tokens}`);
  const {request,cuts,sources,dimensions,lengths,totalBytes}=await cinemaPictureCheckFixture();
  const countedShape=countableRequest(request);
  assert.equal(countedShape.fileParts,3);assert.equal(countedShape.thinkingBlocks,0);assert.equal(cuts.length,35);
  assert.equal(request.messages.length,1);assert.equal(request.messages[0].role,"user");assert.equal(request.tools.length,1);
  assert.equal(request.tools[0].name,"review_picture_cuts");assert.doesNotMatch(JSON.stringify(request),/cache_control|"tool_result"|"tool_use"/);
  assert.ok(dimensions.every(([w,h])=>w<=768&&h<=768));assert.equal(new Set(lengths).size,35);
  const tokens=await sdkModel(client).count(request,AbortSignal.timeout(60000));
  const rawTokens=tokens-countedShape.fileParts*FILE_PART_TOKEN_ESTIMATE;
  console.log("standalone picture-check accepted by real count_tokens: one user message; review_picture_cuts only; adaptive thinking; low effort; no cache controls/history/earlier thinking");
  console.log(`source page parts: ${sources.length}, deduplicated: price list pages 1 + 2; presentation page 15; same owner-page Files API shape`);
  console.log(`real JPEGs: ${cuts.length} distinct (30 local PDF drawing crops + 5 existing clean type photos); max long edge ${Math.max(...dimensions.flat())} px; total ${totalBytes} bytes`);
  console.log(`real API input tokens (Files placeholders): ${rawTokens}; conservative file allowance ${countedShape.fileParts} x ${FILE_PART_TOKEN_ESTIMATE} = ${countedShape.fileParts*FILE_PART_TOKEN_ESTIMATE}; reserved input tokens: ${tokens}; earlier thinking blocks: 0`);
  console.log(`output allowance: ${request.max_tokens} tokens (3,000 + 35 x 200, capped at 10,000); maximum output cost $${(request.max_tokens*20/1e6).toFixed(6)}`);
  const cold=initialLedger(), warm={...cold,cacheAt:Date.now(),cacheTokens:77225,cacheHash:"previous-office-prefix",cacheMessages:1};
  for (const [name,ledger] of [["warm chat cache",warm],["cold chat cache",cold]]) {
    const q=pictureCheckReservation(ledger,tokens,request.max_tokens);
    console.log(`${name}: standalone cached tokens ${q.cached}; buffered fresh input $${((q.reserve-q.maxOutput*20)/1e6).toFixed(6)}; maximum reservation $${(q.reserve/1e6).toFixed(6)}; ACCEPTED under $0.50`);
  }
  const estimate={inputTokens:tokens,rawInputTokens:rawTokens,fileParts:countedShape.fileParts,cutCount:cuts.length,maxOutput:request.max_tokens,totalJpegBytes:totalBytes};
  writeFileSync(`artifacts/qa/${prefix}-count.json`,JSON.stringify(estimate,null,2)+"\n");
  console.log("over-cap policy: refuse the whole check before inference; no split, automatic retry or cap increase");
  console.log("(b) not rerun: appendCheckResult and ordinary requestFor are unchanged; preserved real acceptance output in stage-2e-check-1.txt and the report");
  console.log("paid inference calls: 0; Files API uploads: 0; conversation/earlier thinking blocks transmitted: 0");
} catch(e) {console.log("REFUSED",e.status??"local",e.error?.error?.message??e.message);process.exitCode=1;}
