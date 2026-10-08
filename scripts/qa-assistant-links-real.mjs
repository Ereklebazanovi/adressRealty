import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { lookup } from 'node:dns/promises';
import { createProjectDraft } from '../lib/project-draft.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
import { LINK_COPY } from '../lib/assistant-links.ts';

/** Real Google IO through the exact production HTTP adapter. Only the owner
 * identity and downstream staging are fixtures; no live write/upload/inference.
 * Binary forwarding is slowed in this QA server so progress is reviewable. */
const base='http://127.0.0.1:3100',next=base,out='artifacts/qa',uid='qa-broker';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1],key=env.match(/^GOOGLE_DRIVE_API_KEY\s*=\s*(.*)$/m)?.[1].trim().replace(/^["']|["']$/g,'');
assert.ok(key,'GOOGLE_DRIVE_API_KEY is required');
const folder='1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-';
let downloads=0,linkRequests=0,mode='normal',blockedTurns=0,external=0,googleRequests=0,sequence=0,stored,ledger,cinemaListing;
const errors=[],screenshots=[],captures=[],results=[],sessions=new Map();
const io={resolve:host=>lookup(host,{all:true}),fetch:async(...args)=>{googleRequests++;return fetch(...args);}};
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/api/admin/assistant/links'){
      linkRequests++;const chunks=[];for await(const c of req)chunks.push(c);const controller=new AbortController();res.on('close',()=>controller.abort());
      const r=new Request((req.headers.origin??base)+req.url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks),signal:controller.signal});
      const answer=await handleGoogleLink(r,{verify:async request=>({ok:request.headers.get('authorization')?.startsWith('Bearer '),uid,status:401}),key:mode==='setup'?'':key,io});
      if(answer.ok&&JSON.parse(Buffer.concat(chunks).toString()).url?.includes(folder))cinemaListing=await answer.clone().json();
      res.writeHead(answer.status,Object.fromEntries(answer.headers));
      if(answer.body&&answer.headers.get('content-type')?.includes('application/pdf')){downloads++;const reader=answer.body.getReader();try{while(true){const {value,done}=await reader.read();if(done)break;for(let offset=0;offset<value.length;offset+=65536){if(res.destroyed)break;res.write(value.subarray(offset,offset+65536));await new Promise(r=>setTimeout(r,Math.max(1,Math.ceil(Math.min(65536,value.length-offset)/1000))));}}res.end();}finally{await reader.cancel().catch(()=>{});}}
      else if(answer.body)Readable.fromWeb(answer.body).on('error',()=>res.destroy()).pipe(res);else res.end();return;
    }
    const answer=await fetch(next+req.url,{headers:{accept:req.headers.accept??'*/*'}});res.writeHead(answer.status,Object.fromEntries([...answer.headers].filter(([k])=>!['content-encoding','content-length'].includes(k))));if(answer.body)Readable.fromWeb(answer.body).pipe(res);else res.end();
  }catch(e){errors.push(e.message);res.writeHead(500);res.end();}
});await new Promise(resolve=>server.listen(3101,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());const json=value=>route.fulfill({contentType:'application/json',body:JSON.stringify(value)});
  if(u.origin===base&&u.pathname==='/__qa_auth_seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
  if(u.origin===base&&u.pathname==='/api/admin/assistant/links')return route.continue({url:'http://127.0.0.1:3101'+u.pathname});
  if(u.origin===base&&u.pathname==='/api/admin/assistant'){
    const b=req.method()==='POST'?req.postDataJSON():null;
    if(!b){const id=u.searchParams.get('id');return json(id?sessions.get(id):{conversations:[],defaultCeiling:4});}if(b.action==='cleanup')return json({removed:[],failed:[]});
    if(b.action==='create'){const id='qa-real-links-'+(++sequence),draft=createProjectDraft({id,ownerUid:uid,slug:'conversation-'+id,now:new Date().toISOString()});stored={draft,updateTime:'fixture-1'};ledger=initialLedger();sessions.set(id,{stored,ledger,sources:[]});captures.push([]);return json({stored,ledger});}
    const session=sessions.get(b.id);assert.ok(session);
    if(b.action==='stage'){captures.at(-1).push(b.source);const {data,...metadata}=b.source,source={...metadata,id:String(captures.at(-1).length).padStart(64,'0'),partId:metadata.id,fileId:metadata.kind==='text'?null:'file_fixture',text:metadata.kind==='text'?data:undefined,hash:createHash('sha256').update(data).digest('hex'),createdAt:Date.now()};session.sources.push(source);return json({source});}
    if(b.action==='turn'){blockedTurns++;assert.ok(!b.text?.includes('drive.google.com'));return route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({type:'error',message:'QA: reading stopped before inference.'})+'\n'});}
    throw new Error('No live action allowed: '+b.action);
  }
  if(u.origin===base)return route.continue();
  if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
  if(u.hostname==='firestore.googleapis.com')return json({fields:{}});
  external++;throw new Error('Unexpected external host '+u.hostname);
});
const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
async function screenshotsOf(name){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});await page.locator('[data-link-picker]').scrollIntoViewIfNeeded();if(name.includes('picker'))assert.ok(await page.locator('[data-link-picker]').getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).isVisible());if(name.includes('progress'))assert.ok(await page.getByRole('button',{name:'შეჩერება',exact:true}).isVisible());await page.screenshot({path:out+'/assistant-2b-'+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screenshots.push('assistant-2b-'+name+'-'+width+'.png');}await page.setViewportSize({width:1440,height:1000});}
async function paste(url){await page.getByLabel('შეტყობინება',{exact:true}).evaluate((el,url)=>{el.focus();const data=new DataTransfer();data.setData('text/plain',url);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));},url);}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);
  await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  const driveURL='https://drive.google.com/drive/folders/'+folder;
  await paste(driveURL);await page.getByRole('heading',{name:'CINEMA CITY BY NEXT',exact:true}).waitFor();
  const panel=page.locator('[data-link-picker]');
  assert.ok(await panel.getByRole('checkbox',{name:'Brochure. Cinema City by NEXT.pdf',exact:true}).isDisabled());
  // The real folder has many high-resolution renders. Keep sensible defaults,
  // then explicitly select only the two acceptance files.
  for(const box of await panel.getByRole('checkbox').all())if(await box.isChecked()&&!await box.isDisabled())await box.uncheck();
  const names=['Cinema City Price List.pdf','ENG. Cinema City.pdf'];
  for(const name of names)await panel.getByRole('checkbox',{name,exact:true}).check();
  await panel.getByRole('checkbox',{name:'Brochure. Cinema City by NEXT.pdf',exact:true}).scrollIntoViewIfNeeded();await screenshotsOf('real-picker');
  await panel.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();
  await page.locator('[data-link-progress]').waitFor();await page.waitForFunction(()=>document.querySelector('[data-link-progress] progress')?.value>0);await screenshotsOf('real-progress');
  for(const name of names)await page.getByLabel(name+': მოცილება',{exact:true}).waitFor({timeout:180000});
  await page.waitForFunction(()=>!document.querySelector('[data-link-progress]'),{},{timeout:180000});
  await panel.getByRole('button',{name:'დახურვა',exact:true}).click();
  // Keep the pasted URL in local composer text to prove it is removed before
  // the intercepted ordinary turn. Paste simulation does not insert text.
  await page.getByLabel('შეტყობინება',{exact:true}).fill('Read these files. '+driveURL);
  await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();
  await page.getByText('წაკითხვა შეწყდა. მიღებული მონაცემები გადაამოწმეთ; ავტომატურად აღარ გამეორდება.',{exact:true}).waitFor({timeout:60000});assert.equal(blockedTurns,sequence);console.log('Captured browser parts:',captures.at(-1).length);
  const linked=structuredClone(captures[0]);
  const originals=await page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('adress-assistant',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const rows=await new Promise((resolve,reject)=>{const r=db.transaction('conversations','readonly').objectStore('conversations').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();if(!rows.some(r=>Object.values(r.sourceLinks??{}).some(link=>link.includes("1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-"))))throw new Error("Local provenance missing");const hashes=[];for(const file of rows.flatMap(r=>r.originals)){const bytes=await file.arrayBuffer();hashes.push({name:file.name,bytes:bytes.byteLength,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')});}return hashes;});
  const localNames=['Cinema City Price List.pdf','Cinema City - Presentation - ENG.pdf'];
  const localFiles=await Promise.all(localNames.map(async(name,i)=>{const buffer=await readFile('C:/Users/admin/Desktop/Cinema City/'+name);const original=originals.find(f=>f.name===names[i]);assert.equal(original?.hash,createHash('sha256').update(buffer).digest('hex'));return {name:names[i],mimeType:'application/pdf',buffer};}));
  // A fresh page load uses the same compiled drop path, not a Node substitute.
  await page.reload();await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  await page.locator('input[type=file]').setInputFiles(localFiles);
  for(const name of names)await page.getByLabel(name+': მოცილება',{exact:true}).waitFor({timeout:180000});
  await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();
  await page.getByText('წაკითხვა შეწყდა. მიღებული მონაცემები გადაამოწმეთ; ავტომატურად აღარ გამეორდება.',{exact:true}).waitFor({timeout:60000});assert.equal(blockedTurns,sequence);console.log('Captured browser parts:',captures.at(-1).length);
  const dropped=structuredClone(captures[1]);
  async function normalized(parts){return Promise.all(parts.map(async source=>{const part={...source};delete part.id;if(part.kind==='pdf'){const doc=await PDFDocument.load(Buffer.from(part.data,'base64'));doc.setCreationDate(new Date(0));doc.setModificationDate(new Date(0));part.data=Buffer.from(await doc.save()).toString('base64');}return {...part,data:createHash('sha256').update(part.data).digest('hex')};}));}
  const linkedParts=await normalized(linked),droppedParts=await normalized(dropped);assert.deepEqual(linkedParts,droppedParts);
  for(const name of names)results.push({name,...originals.find(f=>f.name===name),preparedParts:linkedParts.filter(p=>p.name===name).length,sameBytesAndPreparedParts:true});
  await paste('https://drive.google.com/file/d/stage_2b_missing_123456789/view');await page.getByText(LINK_COPY.private,{exact:true}).waitFor();await screenshotsOf('real-refusal');
  await page.locator('[data-link-picker]').getByRole('button',{name:'დახურვა',exact:true}).click();
  // Google's official quickstart sample supplies a real public Sheet, without
  // adding Sheets API permission to the user's Drive-only key.
  await paste('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit');
  await page.getByRole('heading',{name:'Example Spreadsheet',exact:true}).waitFor();
  await page.locator('[data-link-picker]').getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();
  let sheetRelists=0;try{await page.getByLabel('Example Spreadsheet.xlsx: მოცილება',{exact:true}).waitFor({timeout:10000});}catch{
    // Public sample metadata can change between listing and selection. This is
    // an explicit office close/re-paste/reselect, not an application retry.
    await page.getByText(LINK_COPY.changed,{exact:true}).waitFor();sheetRelists++;
    await page.locator('[data-link-picker]').getByRole('button',{name:'დახურვა',exact:true}).click();
    await paste('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit');
    await page.getByRole('heading',{name:'Example Spreadsheet',exact:true}).waitFor();
    await page.locator('[data-link-picker]').getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();
    await page.getByLabel('Example Spreadsheet.xlsx: მოცილება',{exact:true}).waitFor({timeout:60000});
  }
  assert.equal(external,0);assert.deepEqual(errors,[]);
  const listing=cinemaListing;assert.ok(listing);
  await writeFile(out+'/stage-2b-real-list.json',JSON.stringify({...listing,files:listing.files.map(file=>{const metadata={...file};delete metadata.ticket;return metadata;})},null,2)+'\n');
  const result={realGoogle:true,exactHTTPHandler:true,identityFixture:true,downstreamStagingFixture:true,liveWrites:0,paidCalls:0,files:results,listing:{name:listing.name,files:listing.files.length,folders:listing.folders.length,brochureBytes:listing.files.find(f=>f.name==='Brochure. Cinema City by NEXT.pdf').size,brochureDisabled:true},preparedPartCount:linkedParts.length,preparedPartsEqual:true,normalization:'Source IDs and PDF creation/modification timestamps only; local ENG file named to match Drive metadata',indexedDBOriginals:true,localOnlyLinkProvenance:true,publicSheetExport:true,sheetRelists,missingLinkPlainRefusal:true,linkRequests,downloads,googleRequests,blockedTurns,external,errors,screenshots};
  await writeFile(out+'/stage-2b-real-browser.json',JSON.stringify(result,null,2)+'\n');
  await writeFile(out+'/stage-2b-real-parts.json',JSON.stringify(linkedParts,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
}catch(e){await page.screenshot({path:out+'/assistant-2b-real-failure.png'});await writeFile(out+'/assistant-2b-real-failure.json',JSON.stringify({error:e.message,text:await page.locator('body').innerText(),url:page.url(),errors},null,2));throw e;}finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
