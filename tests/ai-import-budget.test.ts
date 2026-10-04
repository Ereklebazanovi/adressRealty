import {test} from "node:test";
import assert from "node:assert/strict";
for(const key of ["API_KEY","AUTH_DOMAIN","PROJECT_ID","STORAGE_BUCKET","MESSAGING_SENDER_ID","APP_ID"])process.env[`NEXT_PUBLIC_FIREBASE_${key}`]="offline";
process.env.ANTHROPIC_API_KEY="offline-test-key-not-a-credential";
const {claimAiCall}=await import("../lib/firebase/ai-import-budget");
const {POST}=await import("../app/api/admin/ai-import/route");
const {hashPayload,quoteRequest}=await import("../lib/ai-import-server");
const quote={uid:"broker",nonce:"12345678-1234-1234-1234-123456789abc",hash:"digest",input:1,maxOutput:1,reserve:100,kind:"extract" as const,files:[],expires:Date.now()+60000};
const run={uid:"broker",id:"run",quotes:[quote.nonce],spent:0,ceiling:10000,expires:Date.now()+60000};

test("atomic spending claims reject replay on separate requests and persist no source content",async()=>{
 const original=globalThis.fetch,claims=new Set<string>();let counter:null|{fields:unknown;updateTime:string}=null;
 globalThis.fetch=async(input,init)=>{
   if(String(input).endsWith("/aiImportUsage/broker"))return counter?Response.json(counter):new Response("",{status:404});
   const body=JSON.parse(String(init?.body));assert.equal(body.writes.length,3);
   for(const w of body.writes.slice(1)){assert.deepEqual(Object.keys(w.update.fields).sort(),["reserve","run"]);if(claims.has(w.update.name))return new Response("",{status:409});}
   body.writes.slice(1).forEach((w:{update:{name:string}})=>claims.add(w.update.name));counter={fields:body.writes[0].update.fields,updateTime:"version"};return Response.json({});
 };
 try{await claimAiCall("broker","offline",quote,run);await assert.rejects(()=>claimAiCall("broker","offline",quote,run));assert.equal(claims.size,2);}
 finally{globalThis.fetch=original;}
});
test("hourly limiter and unavailable rules fail before starting paid generation",async()=>{
 const original=globalThis.fetch;let writes=0;
 globalThis.fetch=async()=>Response.json({fields:{hour:{integerValue:String(Math.floor(Date.now()/3600000))},count:{integerValue:"30"}}});
 try{await assert.rejects(()=>claimAiCall("broker","offline",quote,run),/ამ საათში/);}
 finally{globalThis.fetch=original;}
 globalThis.fetch=async()=>{writes++;return new Response("",{status:403});};
 try{await assert.rejects(()=>claimAiCall("broker","offline",quote,run),/კონტროლი/);assert.equal(writes,1);}
 finally{globalThis.fetch=original;}
});
test("anonymous and invalid tokens cannot reach the paid SDK",async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response("",{status:401});};
 try{
   assert.equal((await POST(new Request("http://localhost/api/admin/ai-import",{method:"POST",body:"{}"}))).status,401);assert.equal(calls,0);
   assert.equal((await POST(new Request("http://localhost/api/admin/ai-import",{method:"POST",body:"{}",headers:{authorization:"Bearer invalid"}}))).status,401);assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test("authenticated quote uses only the free SDK counting endpoint and caps actual body bytes",async()=>{
 const original=globalThis.fetch,urls:string[]=[];
 globalThis.fetch=async(input)=>{
   const url=String(input);urls.push(url);
   if(url.includes("accounts:lookup"))return Response.json({users:[{localId:"broker"}]});
   if(url.includes("/admins/"))return Response.json({});
   if(url.endsWith("/messages/count_tokens"))return Response.json({input_tokens:1000});
   throw new Error("A test tried a paid/unexpected network call");
 };
 try{
   const part={id:"part",fileId:"f",name:"file.csv",kind:"text",mediaType:"text/plain",data:"table",page:0,rows:2};
   const req=new Request("http://localhost/api/admin/ai-import",{method:"POST",body:JSON.stringify({action:"quote",part}),headers:{authorization:"Bearer offline"}});
   const response=await POST(req);assert.equal(response.status,200);assert.ok((await response.json()).reserve>0);assert.ok(urls.some(u=>u.endsWith("/messages/count_tokens")));assert.ok(!urls.some(u=>u.endsWith("/messages")));
   const oversized=new Request("http://localhost/api/admin/ai-import",{method:"POST",body:"x".repeat(4_000_001),headers:{authorization:"Bearer offline"}});
   assert.equal((await POST(oversized)).status,400);
   assert.ok(hashPayload(part).length===64);
 }finally{globalThis.fetch=original;}
});
test("a multi-sheet workbook reserves enough output for mappings and questions before spending",async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(input)=>{
  assert.ok(String(input).endsWith("/messages/count_tokens"));
  return Response.json({input_tokens:28000});
 };
 try{
  const part={id:"p",fileId:"f",name:"book.xlsx",kind:"text" as const,mediaType:"text/plain" as const,data:JSON.stringify({sheets:Array.from({length:6},(_,i)=>({name:String(i),rows:[]}))}),page:0,rows:0};
  const multi=await quoteRequest("broker",part,"extract");
  const single=await quoteRequest("broker",{...part,data:JSON.stringify({sheets:[{name:"one",rows:[]}]})},"extract");
  assert.equal(multi.maxOutput,8192);assert.equal(single.maxOutput,4096);
  assert.equal(multi.reserve-single.reserve,(8192-4096)*20);
 }finally{globalThis.fetch=original;}
});
