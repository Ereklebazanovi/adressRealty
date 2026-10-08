import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createProjectDraft, startEdit, resolveQuestion } from '../lib/project-draft.ts';
import { parseProjectDoc } from '../lib/projects.ts';
import { decodeFields } from '../lib/firebase/projects-read.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
/** Free preview owner actions only; every inference, apply and upload route
 * is refused. All identities/proposals are isolated browser fixtures. */
const base='http://127.0.0.1:3210',uid='qa-broker',out='artifacts/qa';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const f=JSON.parse(await readFile('tests/fixtures/project-drafts/tbilisi-acres.json','utf8'));
const snapshot={project:parseProjectDoc('tbilisi-acres',decodeFields(f.projects.fields)),units:decodeFields(f.availability.fields).units,fileName:'prices.pdf',projectUpdateTime:f.projects.updateTime,boardUpdateTime:f.availability.updateTime};
let draft=startEdit(createProjectDraft({id:'questions-chat',ownerUid:uid,slug:'tbilisi-acres',now:'2026-10-08T10:00:00Z'}),snapshot).draft;
draft.questions=[{id:'drawing-area-labels',question:'ძველი ფართობის მქონე ნახაზები შევცვალოთ?',answer:null},{id:'date',question:'რომელ კვარტალში ჩაბარდება?',answer:null}];
let stored={draft,updateTime:'2026-10-08T10:00:00Z'},ledger=initialLedger(),version=0;
const row={id:draft.id,ownerUid:uid,ownerName:'QA',name:draft.project.name,updateTime:stored.updateTime,spent:0,reserved:0,closed:false,published:false,hasTranscript:true};
const actions=[],errors=[],screens=[];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),json=v=>route.fulfill({contentType:'application/json',body:JSON.stringify(v)});
 if(u.origin===base&&u.pathname==='/__qa_auth_seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
 if(u.origin===base&&u.pathname==='/api/admin/assistant'){
  const b=req.method()==='POST'?req.postDataJSON():null;if(!b)return json(u.searchParams.has('id')?{stored,ledger,sources:[],office:{row,transcript:[]}}:{conversations:[row]});
  actions.push(b);if(b.action==='cleanup')return json({removed:[],failed:[]});if(b.action==='share')return json({shared:true});
  if(b.action==='answer_question'){assert.equal(b.updateTime,stored.updateTime);draft=resolveQuestion(draft,{id:b.questionId,answer:b.answer}).draft;stored={draft,updateTime:'2026-10-08T10:00:'+String(++version).padStart(2,'0')+'Z'};return json({stored});}
  throw Error('Forbidden paid/live action '+b.action);
 }
 if(u.origin===base)return route.continue();
 if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
 if(u.hostname==='firestore.googleapis.com')return json({fields:{}});
 if(u.hostname==='res.cloudinary.com')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="white"/></svg>'});
 throw Error('Unexpected external request '+u.hostname);
});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
async function previewAt(width){await page.setViewportSize({width,height:width===390?844:1000});if(width===390)await page.getByRole('button',{name:'პროექტი',exact:true}).click();}
async function shot(name){for(const width of [1440,390]){await previewAt(width);await page.getByLabel('პროექტის შემოწმება').locator('div.overflow-y-auto').first().evaluate(el=>el.scrollTop=0);await page.screenshot({path:out+'/founder-part-2-'+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push('founder-part-2-'+name+'-'+width+'.png');if(width===390)await page.getByRole('dialog').getByRole('button',{name:'დახურვა'}).click();}await page.setViewportSize({width:1440,height:1000});}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);


 await page.goto(base+'/admin/assistant');await page.getByRole('button',{name:new RegExp(draft.project.name)}).first().click();await page.getByLabel('პასუხი: რომელ კვარტალში ჩაბარდება?',{exact:true}).waitFor();
 await shot('questions');assert.ok((await page.getByLabel('პროექტის შემოწმება').innerText()).includes('დადასტურებამდე დასასრულებელია: რომელ კვარტალში ჩაბარდება?'));
 await page.getByLabel('პასუხი: რომელ კვარტალში ჩაბარდება?',{exact:true}).fill('2028 წლის მესამე კვარტალში');await page.getByLabel('პასუხი: რომელ კვარტალში ჩაბარდება?',{exact:true}).locator('..').locator('..').getByRole('button',{name:'პასუხის შენახვა (უფასო)'}).click();await page.getByLabel('პასუხი: რომელ კვარტალში ჩაბარდება?',{exact:true}).waitFor({state:'detached'});
 assert.equal(draft.questions[1].answer,'2028 წლის მესამე კვარტალში');assert.deepEqual(draft.project.handover,snapshot.project.handover);assert.equal(await page.getByText(/დადასტურებამდე დასასრულებელია:/).count(),0);await page.getByText(/სურათების საკითხი შეგიძლიათ მოგვიანებით/).waitFor();await shot('pictures-can-wait');
 await page.getByRole('button',{name:'ძველი ნახაზები დარჩეს',exact:true}).click();await page.getByRole('button',{name:'ძველი ნახაზები დარჩეს',exact:true}).waitFor({state:'detached'});assert.equal(draft.questions[0].answer,'ძველი ნახაზები დარჩეს');assert.deepEqual(draft.project,snapshot.project);
 assert.deepEqual(actions.filter(a=>!['cleanup','share'].includes(a.action)).map(a=>a.action),['answer_question','answer_question']);assert.equal(errors.length,0);
 const output={screens,freeAnswers:2,modelCalls:0,liveWrites:0,assertions:['short text and choice answer controls','version-locked free owner action','facts stay unchanged after answering','non-picture question blocks in Georgian beside confirm','picture question leaves confirmation free and old media intact','390/1440 no overflow']};console.log(JSON.stringify(output,null,2));await writeFile(out+'/founder-part-2-browser.json',JSON.stringify(output,null,2)+'\n');
}finally{await browser.close();}
