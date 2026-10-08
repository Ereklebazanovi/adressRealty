import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { lookup } from 'node:dns/promises';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
/** Actual compiled picker/handler with strict mocked identity and originals.
 * No draft, upload or inference route can run. Real source checks are separate. */
const base='http://127.0.0.1:3210',uid='qa-broker',out='artifacts/qa',real=process.env.ASSISTANT_LINKS_QA_REAL==='1';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const key=real?env.match(/^GOOGLE_DRIVE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)?.[1]:'mock-drive-ticket-key';assert.ok(key,'GOOGLE_DRIVE_API_KEY required for real checks');
const links=JSON.parse(await readFile(out+'/founder-part-3-links.json','utf8')),message=links.map(l=>'№'+l.number+': '+l.url).join('\n');
const jpeg=await sharp({create:{width:1920,height:1540,channels:3,background:'white'}}).jpeg().toBuffer();
let listRequests=0,downloads=0,forbidden=0;const errors=[],screens=[];
const mockIO={resolve:async()=>[{address:'104.21.80.1'}],fetch:async(input,init)=>{const url=new URL(String(input));assert.equal(url.hostname,'showfiles.net');assert.equal(init.redirect,'manual');assert.equal(new Headers(init.headers).has('X-Goog-Api-Key'),false);if(init.method==='GET')downloads++;return new Response(init.method==='HEAD'?null:jpeg,{headers:{'content-type':'image/jpeg','content-length':String(jpeg.length),'etag':'"mock-v1"','last-modified':'Thu, 08 Oct 2026 08:00:00 GMT'}});}};
const io=real?{resolve:host=>lookup(host,{all:true}),fetch:async(input,init)=>{assert.equal(new URL(String(input)).hostname,'showfiles.net');assert.equal(new Headers(init.headers).has('X-Goog-Api-Key'),false);if(init.method==='GET')downloads++;return fetch(input,init);}}:mockIO;
const prefix=real?'founder-final-showfiles-real-browser-':'founder-final-showfiles-';
const server=createServer(async(req,res)=>{try{const data=[];for await(const c of req)data.push(c);const body=Buffer.concat(data);if(JSON.parse(body).action==='list')listRequests++;const answer=await handleGoogleLink(new Request(base+req.url,{method:'POST',headers:req.headers,body}),{verify:async()=>({ok:true,uid}),key,io});res.writeHead(answer.status,Object.fromEntries(answer.headers));if(answer.body)Readable.fromWeb(answer.body).pipe(res);else res.end();}catch(e){errors.push(e.message);res.writeHead(500);res.end();}});await new Promise(resolve=>server.listen(3213,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),json=v=>route.fulfill({contentType:'application/json',body:JSON.stringify(v)});
 if(u.origin===base&&u.pathname==='/__qa_auth_seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
 if(u.origin===base&&u.pathname==='/api/admin/assistant/links')return route.continue({url:'http://127.0.0.1:3213'+u.pathname});
 if(u.origin===base&&u.pathname==='/api/admin/assistant'){const b=req.method()==='POST'?req.postDataJSON():null;if(!b)return json({conversations:[]});if(b.action==='cleanup')return json({removed:[],failed:[]});forbidden++;throw Error('Forbidden write/paid action '+b.action);}
 if(u.origin===base)return route.continue();
 if(u.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
 if(u.hostname==='firestore.googleapis.com')return json({fields:{}});
 forbidden++;throw Error('Unexpected external '+u.hostname);
});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
async function shot(name){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});await page.screenshot({path:out+'/'+prefix+name+'-'+width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push(prefix+name+'-'+width+'.png');}await page.setViewportSize({width:1440,height:1000});}
try{
  await page.goto(base+'/__qa_auth_seed');await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:'firebase:authUser:'+publicKey+':address-realty',value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);


 await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();await page.getByLabel('შეტყობინება',{exact:true}).fill(message);await page.getByLabel('შეტყობინება',{exact:true}).evaluate((el,text)=>{const data=new DataTransfer();data.setData('text/plain',text);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));},message);
 await page.getByText(/არჩეულია 10 ფაილი/).waitFor();assert.equal(await page.locator('[data-link-picker]').count(),1);assert.equal(await page.locator('[data-link-picker] input:checked').count(),10);assert.equal(listRequests,1);await shot('picker');
 await page.getByRole('button',{name:'არჩეული ფაილების დამატება',exact:true}).click();await page.getByText(/ფაილები დაემატა. დაწერეთ/).waitFor();const mapped=await page.getByLabel('შეტყობინება',{exact:true}).inputValue();assert.equal(mapped,links.map(l=>'№'+l.number+': '+new URL(l.url).pathname.split('/').at(-1)).join('\n'));assert.equal(downloads,10);assert.equal(await page.locator('summary').filter({hasText:/1V/}).count(),10);await shot('attachments');assert.equal(forbidden,0);assert.equal(errors.length,0);
 const output={realOriginals:real,screens,listRequests,downloads,preselected:10,mapped,paidCalls:0,liveWrites:0,assertions:['all ten links in one picker','exact apartment to original filename mapping retained','ten ordinary prepared browser attachments','390/1440 no overflow']};console.log(JSON.stringify(output,null,2));await writeFile(out+'/'+(real?'founder-final-showfiles-real-browser.json':'founder-final-showfiles-browser.json'),JSON.stringify(output,null,2)+'\n');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
