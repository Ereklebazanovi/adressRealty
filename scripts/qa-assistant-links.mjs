import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PDFDocument,StandardFonts } from 'pdf-lib';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
import { LINK_COPY } from '../lib/assistant-links.ts';

/** Production compiled picker, exact HTTP handler and progressive binary stream.
 * Google/identity are strict mocks. All model/staging/write traffic is refused;
 * no paid request, real Google request or live upload is possible here. */
const base='http://127.0.0.1:3100',next='http://127.0.0.1:3100',out='artifacts/qa',uid='qa-broker',key='mock-drive-key';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);doc.addPage([612,792]).drawText('Price list: apartment 401, 56.1 sqm, USD 140000',{x:40,y:700,font,size:14});
const pdf=await doc.save({useObjectStreams:false}),stamp='2026-10-08T08:00:00.000Z',id='price_list_public_123',folder='folder_public_123';
let downloads=0,linkRequests=0,releaseDownload,mode='normal',inference=0,external=0;const errors=[],screenshots=[];
const m=(fields={})=>({id,name:'Price List.pdf',mimeType:'application/pdf',size:String(pdf.length),modifiedTime:stamp,version:'1',capabilities:{canDownload:true},...fields});
const io={resolve:async()=>[{address:'142.250.1.1'}],fetch:async(input,init)=>{
  const u=new URL(String(input));assert.equal(u.hostname,'www.googleapis.com');assert.equal(init.redirect,'manual');assert.equal(new Headers(init.headers).get('X-Goog-Api-Key'),key);
  if(u.searchParams.has('alt')){
    downloads++;let offset=0;
    const stream=new ReadableStream({async pull(c){if(offset>=pdf.length){c.close();return;}if(offset>=512)await new Promise(resolve=>{releaseDownload=resolve;});c.enqueue(pdf.slice(offset,offset+512));offset+=512;},cancel(){releaseDownload?.();}});
    return new Response(stream,{headers:{'content-type':'application/pdf','content-length':String(pdf.length)}});
  }
  if(u.pathname.endsWith('/files')&&!u.searchParams.get('q').includes(folder))return Response.json({files:[m({id:'presentation_public_123',name:'Presentation.pdf'})]});
  if(u.pathname.endsWith('/files'))return Response.json({files:[m(),m({id:'contract_public_123',name:'Contract.pdf'}),m({id:'brochure_public_123',name:'Brochure.pdf',size:'90000000'}),m({id:'film_public_123',name:'Film.mp4',mimeType:'video/mp4'}),m({id:'presentation_folder_123',name:'Presentation',mimeType:'application/vnd.google-apps.folder'})].filter(f=>u.searchParams.get('q').includes(folder)||f.mimeType!=='application/vnd.google-apps.folder')});
  if(u.pathname.endsWith('/'+folder))return Response.json(m({id:folder,name:'Cinema City',mimeType:'application/vnd.google-apps.folder'}));
  if(mode==='private')return new Response('not found',{status:404});
  return Response.json(m(u.pathname.endsWith('/presentation_public_123')?{id:'presentation_public_123',name:'Presentation.pdf'}:{}));
}};
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/api/admin/assistant/links'){
      linkRequests++;const chunks=[];for await(const c of req)chunks.push(c);const controller=new AbortController();res.on('close',()=>controller.abort());
      const r=new Request((req.headers.origin??base)+req.url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks),signal:controller.signal});
      const answer=await handleGoogleLink(r,{verify:async request=>({ok:request.headers.get('authorization')?.startsWith('Bearer '),uid,status:401}),key:mode==='setup'?'':key,io});
      res.writeHead(answer.status,Object.fromEntries(answer.headers));if(answer.body)Readable.fromWeb(answer.body).on('error',()=>res.destroy()).pipe(res);else res.end();return;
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
    if(!b)return json({conversations:[],defaultCeiling:4});if(b.action==='cleanup')return json({removed:[],failed:[]});inference++;throw new Error('No model or write action allowed: '+b.action);
  }
  if(u.origin===base)return route.continue();
  if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
  if(u.hostname==='firestore.googleapis.com')return json({fields:{}});
  external++;throw new Error('Unexpected external host '+u.hostname);
});
const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
async function screenshotsOf(name){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});await page.locator('[data-link-picker]').scrollIntoViewIfNeeded();if(name==='picker')assert.ok(await page.locator('[data-link-picker]').getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).isVisible());if(name==='progress')assert.ok(await page.getByRole('button',{name:'შეჩერება',exact:true}).isVisible());await page.screenshot({path:out+'/assistant-2b-'+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screenshots.push('assistant-2b-'+name+'-'+width+'.png');}await page.setViewportSize({width:1440,height:1000});}
async function paste(url){await page.getByLabel('შეტყობინება',{exact:true}).evaluate((el,url)=>{el.focus();const data=new DataTransfer();data.setData('text/plain',url);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));},url);}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);
  await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  await paste('https://drive.google.com/drive/folders/'+folder);await page.getByRole('heading',{name:'Cinema City',exact:true}).waitFor();
  const panel=page.locator('[data-link-picker]');assert.equal(await panel.getByRole('checkbox',{name:'Contract.pdf',exact:true}).first().isChecked(),false);assert.equal(await panel.getByRole('checkbox',{name:'Brochure.pdf',exact:true}).first().isDisabled(),true);assert.equal(await panel.getByRole('checkbox',{name:'Film.mp4',exact:true}).first().isDisabled(),true);
  assert.ok(await panel.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).isVisible());await screenshotsOf('picker');await panel.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();await page.locator('[data-link-progress]').waitFor();await page.waitForFunction(()=>document.querySelector('[data-link-progress] progress')?.value>0);await screenshotsOf('progress');
  const pump=setInterval(()=>releaseDownload?.(),30);await page.getByLabel('Price List.pdf: მოცილება',{exact:true}).waitFor();await page.getByLabel('Presentation.pdf: მოცილება',{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('[data-link-progress]'));clearInterval(pump);
  assert.equal(inference,0);await panel.getByRole('button',{name:'დახურვა',exact:true}).click();
  mode='private';await paste('https://drive.google.com/file/d/private_missing_123/view');await page.getByText(LINK_COPY.private,{exact:true}).waitFor();await screenshotsOf('refusal');await page.locator('[data-link-picker]').getByRole('button',{name:'დახურვა',exact:true}).click();
  mode='setup';await paste('https://drive.google.com/file/d/missing_config_123/view');await page.getByText(LINK_COPY.setup,{exact:true}).waitFor();await screenshotsOf('setup');
  assert.equal(external,0);assert.equal(inference,0);assert.deepEqual(errors,[]);
  const result={mockedOnly:true,exactHTTPHandler:true,streamedProgress:true,plainSetupAndPrivate:true,largeBrochureDisabled:true,originalByteHash:createHash('sha256').update(pdf).digest('hex'),screenshots,linkRequests,downloads,paidCalls:0,external,errors};await writeFile(out+'/assistant-2b-browser-result.json',JSON.stringify(result,null,2));console.log('Stage 2b mocked browser passed: '+JSON.stringify(result));
}catch(e){await page.screenshot({path:out+'/assistant-2b-failure.png'});await writeFile(out+'/assistant-2b-failure.json',JSON.stringify({error:e.message,text:await page.locator('body').innerText(),url:page.url(),errors},null,2));throw e;}finally{releaseDownload?.();await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
