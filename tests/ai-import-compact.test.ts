import {test} from "node:test";
import assert from "node:assert/strict";
import type {Message} from "@anthropic-ai/sdk/resources/messages";
import {parseAiExtraction,AI_MAX_OUTPUT,type PackagePart} from "../lib/ai-import";
import {expandCompactPage} from "../lib/ai-import-compact";
import {messageResult,quoteRequest,requestFor} from "../lib/ai-import-server";
import {tablePageHint} from "../lib/ai-import-prepare";

const files=[{id:"prices",name:"ფასები .pdf"}],source={file:files[0].name,sheet:"",page:1,row:0};
const rows=Array.from({length:135},(_,i)=>["2-1",Math.floor(i/12)+1,`N${String(i+1).padStart(3,"0")}`,i%2,50.5,i%11 ? 75_750 : -1]);
const page={source,layouts:["1 საძინებელი","2 საძინებელი"],totalRows:rows.length,rows};
const envelope=(data:unknown)=>({records:[{kind:"page",data:JSON.stringify(data)}]});

test("a dense compact page expands every apartment with one shared original source and passes the strict parser",()=>{
  const parsed=parseAiExtraction(envelope(page),files);
  assert.equal(parsed.units.length,135);assert.deepEqual(parsed.issues,[]);
  assert.equal(parsed.units[0].number,"N001");assert.equal(parsed.units.at(-1)?.number,"N135");
  assert.equal(parsed.units[0].priceUsd,null);assert.equal(parsed.units[1].priceUsd,75_750);assert.equal(parsed.units[0].areaSqm,50.5);
  assert.ok(parsed.units.every(u=>u.blankStatus && u.status==="available" && u.source.file===source.file && u.source.page===1));
  assert.ok(JSON.stringify(envelope(page)).length<JSON.stringify({units:expandCompactPage(page)}).length/3);
});
test("compact rows preserve explicit status, competing prices, views and gaps without invented apartment identities",()=>{
  const p={...page,totalRows:3,rows:[["2-1",1,"N007",0,40,50_000,"r",["sea"],[["cash",50_000],["installment",55_000]]],["2-2",1,"N011",1,50,-1,"s"],["2-1",1,"N021",0,40,50_000,"a"]]};
  const parsed=parseAiExtraction(envelope(p),files);
  assert.deepEqual(parsed.issues,[]);assert.deepEqual(parsed.units.map(u=>u.number),["N007","N011","N021"]);
  assert.deepEqual(parsed.units.map(u=>u.status),["reserved","sold","available"]);
  assert.deepEqual(parsed.units[0].priceOptions,[{label:"cash",priceUsd:50_000},{label:"installment",priceUsd:55_000}]);assert.deepEqual(parsed.units[0].views,["sea"]);
});
test("a declared incomplete table, malformed row or rejected row fails the paid part with its usage retained",()=>{
  for(const broken of [{...page,totalRows:136},{...page,rows:[...rows.slice(0,-1),["2-1",1,"N135",0,-1,10]]},{...page,rows:[...rows.slice(0,-1),["2-1",1,"N135",0,40,10,"colour"]]}]){
    const message={stop_reason:"end_turn",content:[{type:"text",text:JSON.stringify(envelope(broken))}],usage:{input_tokens:100,output_tokens:200}} as Message;
    const result=messageResult(message,files);
    assert.ok(result.extraction);assert.match(result.error!,/ყველა ბინა/);assert.equal(result.cost,4400);
  }
});
test("an independently counted source verifies a model row-count typo; missing source rows still fail and retain paid evidence",()=>{
  const message={stop_reason:"end_turn",content:[{type:"text",text:JSON.stringify(envelope({...page,totalRows:136}))}],usage:{input_tokens:100,output_tokens:200}} as Message;
  const complete=messageResult(message,files,135),missing=messageResult(message,files,136);
  assert.equal(complete.error,undefined);assert.equal(complete.extraction?.units.length,135);
  assert.ok(missing.error);assert.equal(missing.extraction?.units.length,135);assert.equal(missing.cost,4400);
  const decimal=parseAiExtraction(envelope({...page,totalRows:1,rows:[["2-1",7,"N24",1,52.6,123456.5]]}),files);
  assert.deepEqual(decimal.issues,[]);assert.equal(decimal.units[0].priceUsd,123457);
});
test("dense pages reserve 32768 total output tokens with low extraction effort; drawings keep the smaller ceiling",async()=>{
  process.env.ANTHROPIC_API_KEY="test-not-live";
  const part:PackagePart={id:"p",fileId:"prices",name:files[0].name,kind:"pdf",mediaType:"application/pdf",data:"YQ==",page:1,rows:50,tableLike:true};
  let counts=0;
  const client={messages:{countTokens:async()=>{counts++;return {input_tokens:2000};}}} as unknown as Parameters<typeof quoteRequest>[3];
  const dense=await quoteRequest("broker",part,"extract",client),drawing=await quoteRequest("broker",{...part,tableLike:false},"extract",client);
  assert.equal(counts,2);assert.equal(dense.maxOutput,AI_MAX_OUTPUT);assert.equal(drawing.maxOutput,8000);assert.ok(dense.reserve<1e6);
  assert.equal(requestFor(part,"extract",dense.maxOutput).output_config?.effort,"low");
  assert.ok(tablePageHint(files[0].name).tableLike);assert.equal(tablePageHint("ბლოკი 2.pdf").tableLike,false);
  const numbered=Array.from({length:105},(_,i)=>({str:`N${i}`,transform:[1,0,0,1,0,i*10]}));
  assert.ok(tablePageHint("scan.pdf",[{str:"Apartment number, area, price"},...numbered]).tableLike);
  assert.equal(tablePageHint("block.pdf",numbered).tableLike,false);
  assert.equal((await quoteRequest("broker",{...part,rows:253,tableLike:false},"extract",client)).maxOutput,8000);
});
