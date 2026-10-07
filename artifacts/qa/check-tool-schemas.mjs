import { readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { requestFor, sdkModel } from "../../lib/assistant/model.ts";
import { pictureCheckMessages } from "../../lib/assistant/picture-check.ts";
import { createProjectDraft } from "../../lib/project-draft.ts";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { appendCheckResult } from "../../lib/assistant/check-history.ts";
import { cachePrefixHash, initialLedger, reservation } from "../../lib/assistant/budget.ts";

// Free check: count_tokens validates every tool schema exactly as the paid
// call would. Run before any paid assistant conversation after a tool change.
const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const client = new Anthropic({ apiKey: env.match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g, ""), maxRetries: 0 });
const tools = requestFor([]).tools;
const output = [], print = console.log;
console.log = (...args) => { const line = args.join(" "); output.push(line); print(line); writeFileSync("artifacts/qa/stage-2e-check-1.txt", output.join("\n") + "\n"); };
try {
  const r = await client.messages.countTokens({ model: "claude-opus-5-5", tools, thinking: { type: "adaptive" }, messages: [{ role: "user", content: "test" }] });
  console.log("tools accepted:", tools.length, "input tokens", r.input_tokens);
  const files = ["Cinema City Price List.pdf", "Cinema City - Presentation - ENG.pdf"];
  const pages = await Promise.all(files.map(async name => (await PDFDocument.load(readFileSync("C:/Users/admin/Desktop/Cinema City/" + name))).getPageCount()));
  const jpeg = await sharp(readFileSync("artifacts/qa/assistant-2e-401-after.jpg")).resize({width:768,height:768,fit:"inside",withoutEnlargement:true}).jpeg().toBuffer();
  const box = { x: .371, y: .367, width: .190, height: .170 };
  const cuts = Array.from({length:35}, (_,i) => ({id:(i+1).toString(16).padStart(64,"0"),toolId:`tool-cut-${i}`,name:files[i<30?0:1],page:i<15?1:i<30?2:15,input:{source_id:(i<30?1:2).toString(16).padStart(64,"0"),box,...(i<30?{purpose:"drawing",number:String((i<15?401:801)+i%15),printed_label:String((i<15?401:801)+i%15),block:"",areaSqm:56.1}:{purpose:"plan",boardPlan:["Petite Studio","Studio","One bedroom","Two bedrooms","Three bedrooms"][i-30]})},url:`https://res.cloudinary.com/qa/image/upload/v1/fixture-${i}.jpg`,status:"applied",result:JSON.stringify({ok:true,image:`https://res.cloudinary.com/qa/image/upload/v1/fixture-${i}.jpg`})}));
  // Reuse a previously paid, genuine signed block from the broker's local
  // history copy. A made-up signature is refused even with drop_block.
  // Never commit or print this private block; saved-thinking.mjs recovers it
  // without navigating the live app or making an inference request.
  const thinkingPath = process.env.ASSISTANT_CHECK_THINKING_FILE;
  if (!thinkingPath) throw new Error("Provide an explicitly approved, previously returned signed thinking fixture through ASSISTANT_CHECK_THINKING_FILE. This script never creates one through paid inference.");
  const thinking = JSON.parse(readFileSync(thinkingPath, "utf8"));
  const history = [{role:"user",content:[{type:"text",text:"Please update Cinema City from these two PDFs: add the five plan pictures and thirty apartment drawings, preserving their printed numbers."},...files.flatMap((name,f)=>Array.from({length:pages[f]},(_,p)=>({type:"document",source:{type:"file",file_id:`file_fixture_${f}_${p}`},title:`${name}, page ${p+1}`})))]},{role:"assistant",content:[thinking,...cuts.map(c=>({type:"tool_use",id:c.toolId,name:"cut_page_picture",input:c.input}))]},{role:"user",content:cuts.map(c=>({type:"tool_result",tool_use_id:c.toolId,content:c.result}))}];
  const model = sdkModel(client), count = messages => model.count(requestFor(messages), AbortSignal.timeout(60000));
  const messages = await pictureCheckMessages(history, cuts, createProjectDraft({id:"schema",ownerUid:"qa",slug:"schema",now:new Date().toISOString()}), {reviewImage:async()=>({type:"image",source:{type:"base64",media_type:"image/jpeg",data:jpeg.toString("base64")}})}, AbortSignal.timeout(30000));
  const tokens = await count(messages);
  console.log(`(a) picture-check history accepted: office -> assistant thinking + 35 cut_page_picture -> user 35 tool_results -> check with 35 real inline JPEGs; drop_block binding; reserved input tokens ${tokens}`);
  const recut = {...cuts[0],id:"f".repeat(64),toolId:"tool-check-recut-401",recutOf:cuts[0].id,input:{...cuts[0].input,replace_image:cuts[0].url,box:{x:.35,y:.35,width:.22,height:.20}}};
  const completed = appendCheckResult(history,{cutIds:cuts.map(c=>c.id),summary:"სურათები შემოწმებულია. 401 ხელახლა ამოჭრილია."},[recut]);
  const next = [...completed,{role:"user",content:"Please confirm the project facts and explain which pictures need office review."}];
  const nextTokens = await count(next);
  console.log(`(b) NEXT office history accepted: appendCheckResult synthetic assistant text + recut tool_use (no thinking) -> user tool_result -> office message; drop_block binding; reserved input tokens ${nextTokens}`);
  // Only this content-free figure comes from the saved spending receipt:
  // 74,324 cache-read + 2,901 cache-write tokens on the original 35-cut call.
  // The API sees the synthetic shape above, not the private conversation.
  const prefixTokens = 77_225, now=Date.now(), cold=initialLedger();
  const warm={...cold,cacheTokens:prefixTokens,cacheAt:now,cacheHash:cachePrefixHash(history.slice(0,1)),cacheMessages:1};
  console.log(`Cinema City estimate fixture: two PDFs (${pages.join(" + ")} pages), conservatively all 23 pages represented as Files API parts (the saved conversation had 22); 30 drawings + 5 plan pictures; 35 representative real 768-edge JPEGs (${jpeg.length} bytes each), not a paid invoice. Warm case uses 77,225 recorded cached tokens, assuming the same prefix was warmed under the current tools.`);
  for(const [name,ledger] of [["warm cache (previous office prefix)",warm],["cold cache",cold]]){
    const cached=name.startsWith("warm")?prefixTokens:0,inputCost=Math.ceil(cached*.2+Math.ceil((tokens-cached)*1.15)*8);
    try{const q=reservation(ledger,messages,tokens,0,now,500000);console.log(`${name}: cached tokens ${q.cached}; buffered input/cache-write estimate $${(inputCost/1e6).toFixed(6)}; output allowance ${q.maxOutput}; maximum reservation $${(q.reserve/1e6).toFixed(6)}; accepted under $0.50.`);}
    catch{console.log(`${name}: cached tokens ${cached}; buffered input/cache-write estimate $${(inputCost/1e6).toFixed(6)}; plus minimum 1024 output tokens $0.020480 = $${((inputCost+20480)/1e6).toFixed(6)}; REFUSED before inference by $0.50 cap.`);}
  }
  console.log("paid inference calls: 0");
} catch (e) {
  console.log("REFUSED", e.status, e.error?.error?.message ?? e.message);
  process.exitCode = 1;
}
