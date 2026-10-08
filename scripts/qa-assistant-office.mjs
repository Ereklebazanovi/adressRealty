import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createProjectDraft } from '../lib/project-draft.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
/** Compiled UI, mocked identity/storage only. Paid and live write routes are
 * never contacted. Inspect the mirror before a deliberately interrupted turn. */
const base=process.env.ASSISTANT_QA_URL??'http://127.0.0.1:3210',uid='qa-broker',out='artifacts/qa';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const draft=createProjectDraft({id:'own-chat',ownerUid:uid,slug:'qa-office',now:'2026-10-08T10:00:00Z'});draft.project.name='Office QA';
const stored={draft,updateTime:'2026-10-08T10:00:00Z'},ledger=initialLedger();
const rows=[{id:'shared-chat',ownerUid:'founder',ownerName:'Emin',name:'Cinema City',updateTime:stored.updateTime,spent:1200000,reserved:50000,closed:false,published:false,hasTranscript:true},{id:'own-chat',ownerUid:uid,ownerName:'QA',name:'Office QA',updateTime:stored.updateTime,spent:0,reserved:0,closed:false,published:false,hasTranscript:true},{id:'old-chat',ownerUid:uid,ownerName:'QA',name:'Old conversation',updateTime:stored.updateTime,spent:200000,reserved:0,closed:false,published:false,hasTranscript:false}];
const shared={row:rows[0],transcript:[{role:'user',text:'Please read the new developer figures.',files:['NEXT prices.docx']},{role:'assistant',text:'I have read the apartments. Please confirm the handover date.'}]};
const actions=[],errors=[],screens=[];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),json=v=>route.fulfill({contentType:'application/json',body:JSON.stringify(v)});
 if(u.origin===base&&u.pathname==='/__qa_auth_seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
 if(u.origin===base&&u.pathname==='/api/admin/assistant'){
   const b=req.method()==='POST'?req.postDataJSON():null;
   if(!b){const id=u.searchParams.get('id');if(!id)return json({conversations:rows});if(id==='shared-chat')return json({readOnly:true,office:shared});return json({stored:{...stored,draft:{...draft,id}},ledger,sources:[],office:{row:rows.find(r=>r.id===id),transcript:[]}});}
   actions.push(b);if(b.action==='cleanup')return json({removed:[],failed:[]});if(b.action==='share')return json({shared:true});if(b.action==='turn')return route.fulfill({status:200,contentType:'application/x-ndjson',body:JSON.stringify({type:'error',message:'მოსალოდნელი სატესტო შეწყვეტა.'})+'\n'});throw Error('Unexpected action '+b.action);
 }
 if(u.origin===base)return route.continue();
 if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
 if(u.hostname==='firestore.googleapis.com')return json({fields:{}});
 throw Error('Unexpected external request '+u.hostname);
});
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
async function shot(name){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});if(name==='list'&&width===390)await page.getByRole('button',{name:'საუბრების მენიუ'}).click();await page.screenshot({path:out+'/founder-part-1-'+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');screens.push('founder-part-1-'+name+'-'+width+'.png');if(name==='list'&&width===390)await page.getByRole('dialog').getByRole('button',{name:'დახურვა'}).click();}await page.setViewportSize({width:1440,height:1000});}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);

 await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
 await shot('list');await page.getByRole('button',{name:/Cinema City/}).first().click();
 await page.getByText('NEXT prices.docx',{exact:true}).waitFor();assert.equal(await page.getByLabel('შეტყობინება',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'დადასტურება',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:/Cinema City: მოქმედებები/}).count(),0);await shot('read-only');
 await page.getByRole('button',{name:/Old conversation/}).first().click();await page.getByText(/ამ ძველი საუბრის შეტყობინებები დარჩა/).waitFor();await shot('legacy');
 await page.evaluate(async value=>{const r=indexedDB.open('adress-assistant',1);await new Promise((resolve,reject)=>{r.onupgradeneeded=()=>r.result.createObjectStore('conversations',{keyPath:'id'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('conversations','readwrite');tx.objectStore('conversations').put(value);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=reject;};});},{version:1,id:'own-chat',ownerUid:uid,officeShared:true,stored,ledger,messages:[{role:'user',content:'SDK-EVIDENCE-SECRET'}],sources:[],originals:[],receipts:[],transcript:[{role:'user',text:'Owner message',files:['original.pdf']}],interrupted:false});
 await page.getByRole('button',{name:/Office QA/}).first().click();await page.getByLabel('შეტყობინება',{exact:true}).waitFor();await shot('owner');
 await page.getByLabel('შეტყობინება',{exact:true}).fill('A new office question before reading');await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();await page.getByText('მოსალოდნელი სატესტო შეწყვეტა.',{exact:true}).waitFor();
 const turn=actions.findIndex(b=>b.action==='turn'),mirror=actions.findIndex(b=>b.action==='share'&&JSON.stringify(b.chunks).includes('A new office question before reading'));assert.ok(mirror>=0&&mirror<turn);assert.ok(!actions.filter(b=>b.action==='share').some(b=>JSON.stringify(b).includes('SDK-EVIDENCE-SECRET')));assert.equal(errors.length,0);
 const output={screens,assertions:['all new office conversations listed','other owner read-only: no composer/confirm/delete','legacy owner-only line','owner continues with local history','visible user words mirrored before interrupted turn','SDK evidence excluded','390/1440 no horizontal overflow'],paidCalls:0,liveWrites:0};console.log(JSON.stringify(output,null,2));await writeFile(out+'/founder-part-1-browser.json',JSON.stringify(output,null,2)+'\n');
}finally{await browser.close();}
