import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
import { createProjectDraft } from '../lib/project-draft.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
import { runTurn } from '../lib/assistant/turn.ts';
import { LINK_COPY } from '../lib/assistant-links.ts';

/** Compiled panel and real link/prepare/runTurn paths. Recorded public fixtures
 * supply both catalogues; identity, model and every writer are local mocks.
 * Any unhandled API or external request fails the test, never reaches live
 * Firestore, model, uploads or the publishers. No production auth backdoor. */
const base = process.env.ASSISTANT_QA_BASE ?? 'http://127.0.0.1:3200', out = 'artifacts/qa/alliance-okto', uid = 'qa-broker', key = 'isolated-catalogue-browser-key';
await mkdir(out, { recursive:true });
const a = JSON.parse(await readFile('tests/fixtures/catalogues/alliance-highline.json','utf8'));
const o = JSON.parse(await readFile('tests/fixtures/catalogues/okto-17.json','utf8'));
const publicKey = (await readFile('.env.local','utf8')).match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const links = ['https://alliance.ge/ge/projects/alliance-highline', 'https://oktogroup.ge/en/project/17/plan?page=2'];
const errors = [], turns = [], observed = [], screenshots = [];
let stored, ledger, sources = [], sequence = 0, mockedCalls = 0, refusal = false;
const digest = s => createHash('sha256').update(s).digest('hex');
const io = { resolve:async()=>[{address:'104.21.80.1'}], fetch:async(input,init)=>{
  const u = new URL(String(input)); assert.equal(init.credentials,'omit');
  if(refusal)return new Response('source changed',{status:503});
  if(u.hostname==='alliance.ge'){
    const body=JSON.parse(init.body), action=u.pathname.split('/').at(-1);
    const value=action==='getProjects'?[a.project]:action==='getBlocks'?a.blocks:action==='getTypes'?a.types:action==='getFlats'?body.pageNumber===1?a.flats:[]:null;
    assert.ok(value);return Response.json(value);
  }
  assert.equal(u.hostname,'oktogroup.ge');const r=[...o.pages,...o.floors].find(r=>r.url===u.href);assert.ok(r);return new Response(r.html,{headers:{'content-type':'text/html'}});
} };
const relay=createServer(async(req,res)=>{
  try {const chunks=[];for await(const c of req)chunks.push(c);const answer=await handleGoogleLink(new Request(base+req.url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks)}),{verify:async()=>({ok:true,uid}),key,io});res.writeHead(answer.status,Object.fromEntries(answer.headers));if(answer.body)Readable.fromWeb(answer.body).pipe(res);else res.end();}
  catch(e){errors.push(e.message);res.writeHead(500);res.end();}
});await new Promise(r=>relay.listen(3201,'127.0.0.1',r));
const store={drafts:{getOwn:async()=>structuredClone(stored),apply:async()=>{throw new Error('No proposal write expected');}},ownSources:async()=>sources,
  getLedger:async()=>({value:structuredClone(ledger),updateTime:'ledger'}),claim:async(_id,old,_version,nonce,reserve)=>{ledger={...old,calls:old.calls+1,reserved:reserve,pending:nonce,pendingAt:Date.now()};return{value:structuredClone(ledger),updateTime:'claimed'};},putLedger:async(_id,value)=>{ledger=value;return{value:structuredClone(ledger),updateTime:'settled'};}};
const acknowledgement='ფასების ფაილი ან ბინების ცხრილის სქრინშოტი დაამატეთ.';
const reply=count=>`მივიღე ${count} ბინის მონაცემები. გადახედეთ მასალას.`;
const model={count:async()=>10000,final:async()=>{
  mockedCalls++;let text=acknowledgement;
  if(!refusal){const table=sources.find(s=>s.name.includes('apartments.csv'));assert.ok(table);const rows=JSON.parse(table.text).sheets[0].rows.slice(1).map(r=>r.cells), isAlliance=table.name.startsWith('Alliance');
    assert.equal(rows.length,isAlliance?50:464);assert.ok(rows.every(r=>r[8]==='available'));
    if(isAlliance)assert.equal(rows[0][4],'268312');else{assert.ok(rows.every(r=>r[4]===null));assert.ok(rows.some(r=>r[1]==='B'&&r[10]==='A'));}
    assert.ok(sources.some(s=>s.name.endsWith('source.txt')&&s.text.includes('Omitted apartments never prove a sale')));
    observed.push({name:table.name,apartments:rows.length,blocks:[...new Set(rows.map(r=>r[1]))],unknownPrices:rows.filter(r=>r[4]===null).length});text=reply(rows.length);}
  return{id:'qa-'+mockedCalls,role:'assistant',type:'message',model:'claude-opus-5-5',content:[{type:'text',text}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:100,output_tokens:30,cache_creation_input_tokens:10000,cache_read_input_tokens:0,cache_creation:{ephemeral_1h_input_tokens:10000,ephemeral_5m_input_tokens:0}}};
}};
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),json=body=>route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
  if(u.origin===base&&u.pathname==='/__qa_auth_seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
  if(u.origin===base&&u.pathname==='/api/admin/assistant/links')return route.fulfill({response:await context.request.fetch('http://127.0.0.1:3201'+u.pathname,{method:'POST',headers:req.headers(),data:req.postDataBuffer()})});
  if(u.origin===base&&u.pathname==='/api/admin/assistant'){
    const b=req.method()==='POST'?req.postDataJSON():null;if(!b)return json(u.searchParams.has('id')?{stored,ledger,sources}:{conversations:[],defaultCeiling:4});
    if(b.action==='cleanup')return json({removed:[],failed:[]});if(b.action==='share')return json({shared:true});
    if(b.action==='create'){const id='qa-catalogue-'+ ++sequence;stored={draft:createProjectDraft({id,ownerUid:uid,slug:'conversation-'+id,now:new Date().toISOString()}),updateTime:'fixture-'+sequence};ledger=initialLedger();sources=[];return json({stored,ledger,officeShared:true});}
    if(b.action==='stage'){const{data,...meta}=b.source,source={...meta,id:digest(meta.id),partId:meta.id,fileId:null,text:data,hash:digest(data),createdAt:Date.now()};sources.push(source);return json({source});}
    if(b.action==='turn'){const{action,...payload}=b;void action;turns.push(payload);const events=[];await runTurn(payload,store,model,e=>events.push(e),AbortSignal.timeout(30000));return route.fulfill({contentType:'application/x-ndjson',body:events.map(e=>JSON.stringify(e)+'\n').join('')});}
    throw new Error('Live action forbidden: '+b.action);
  }
  if(u.origin===base&&u.pathname.startsWith('/api/'))throw new Error('Unmocked API forbidden: '+u.pathname);
  if(u.origin===base)return route.continue();
  if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
  if(u.hostname==='firestore.googleapis.com'){assert.ok(!u.pathname.endsWith(':commit'));return json({fields:{}});}
  throw new Error('External network forbidden: '+u.hostname);
});
const page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
async function shot(name){for(const width of[1440,390]){await page.setViewportSize({width,height:width===390?844:1000});await page.screenshot({path:out+'/browser-'+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screenshots.push('browser-'+name+'-'+width+'.png');}await page.setViewportSize({width:1440,height:1000});}
async function fresh(){await page.locator('nav[aria-label="საუბრები"]').getByRole('button',{name:'ახალი საუბარი',exact:true}).first().click();}
async function paste(link){const box=page.getByLabel('შეტყობინება',{exact:true});await box.fill('წაიკითხე ამ პროექტის ბინები: '+link);await box.evaluate((el,link)=>{const data=new DataTransfer();data.setData('text/plain',link);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));},link);}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async({publicKey,uid})=>{const jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=reject;};r.onerror=reject;});},{publicKey,uid});
  await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  for(let i=0;i<links.length;i++){
    if(i)await fresh();await paste(links[i]);const panel=page.locator('[data-link-picker]');await panel.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).waitFor();assert.equal(await panel.locator('input:checked').count(),2);await shot((i?'okto':'alliance')+'-picker');
    await panel.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();await panel.waitFor({state:'detached'});await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();await page.getByText(reply(i?464:50),{exact:false}).waitFor();assert.ok(!turns.at(-1).text.includes('https://'));await shot((i?'okto':'alliance')+'-read');
  }
  await fresh();refusal=true;await paste(links[0]);const panel=page.locator('[data-link-picker]');await page.getByText(LINK_COPY.catalogue,{exact:true}).waitFor();await shot('source-refusal');await panel.getByRole('button',{name:'დახურვა',exact:true}).click();await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();await page.getByText(acknowledgement,{exact:false}).waitFor();assert.ok(!turns.at(-1).text.includes('alliance.ge'));
  assert.equal(mockedCalls,3);assert.equal(errors.length,0);const report={at:new Date().toISOString(),base,observed,unreadableSourceRefusal:true,sendAfterRefusal:true,mockedModelCalls:mockedCalls,paidCalls:0,liveWrites:0,uploads:0,screenshots,errors};await writeFile(out+'/browser-proof.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await page.screenshot({path:out+'/browser-failure.png'});console.error(e);console.error((await page.locator('body').innerText()).slice(-1800));process.exitCode=1;}
finally{await browser.close();relay.closeAllConnections();await new Promise(r=>relay.close(r));}
