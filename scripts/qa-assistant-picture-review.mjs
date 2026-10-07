import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { runTurn } from '../lib/assistant/turn.ts';
import { stageSource } from '../lib/assistant/files.ts';

/** Compiled production UI, real local PDF rendering, production stores and
 * injected model results. Every external request is intercepted; no paid API,
 * live identity, Firestore write or Cloudinary upload can escape this script. */
for(const k of ['API_KEY','AUTH_DOMAIN','PROJECT_ID','STORAGE_BUCKET','MESSAGING_SENDER_ID','APP_ID'])process.env[`NEXT_PUBLIC_FIREBASE_${k}`]='cut-test';
process.env.ANTHROPIC_API_KEY='mock-key';process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME='cut-test';process.env.CLOUDINARY_API_KEY='mock-key';process.env.CLOUDINARY_API_SECRET='mock-secret';
const {AssistantCutStore}=await import('../lib/assistant/cut-store.ts'),{cutAssets}=await import('../lib/assistant/cut-assets.ts'),{runPictureCheck}=await import('../lib/assistant/picture-check.ts'),{mockAssistantRest}=await import('../tests/helpers/assistant-rest.ts'),{parseProjectDoc}=await import('../lib/projects.ts');
const net=mockAssistantRest(),store=new AssistantCutStore('qa-broker','mock-token'),base='http://127.0.0.1:3100',output='artifacts/qa';
const env=await readFile('.env.local','utf8'),publicKey=env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const proof=JSON.parse(await readFile(output+'/assistant-2e-401-proof.json','utf8'));
const before=await readFile(output+'/assistant-2e-401-before.jpg'),good=await readFile(output+'/assistant-2e-401-after.jpg');
const mainPhoto=await readFile('C:/Users/admin/Desktop/Cinema City/type-photos-clean/Petite-Studio.jpg').catch(()=>good);
const boxes={402:{x:.371,y:.21,width:.196,height:.235},403:{x:.561,y:.115,width:.063,height:.308},404:{x:.607,y:.115,width:.084,height:.311}};
const media=new Map(),errors=[],screenshots=[],requests=[];let calls=0,checks=0,uploads=0,files=0,activeId,mode='public',officeRecut=false;
const imageUrl=(id,type='upload')=>`https://res.cloudinary.com/cut-test/image/${type}/v1/${id}.jpg`;
const assetApi=cutAssets(),assets={...assetApi,find:async c=>media.get(c.publicId)?.url??null,delete:async c=>{media.delete(c.publicId);},reviewImage:async c=>{const asset=media.get(c.publicId);assert.equal(asset.url,c.url);const bytes=await sharp(asset.bytes).resize({width:768,height:768,fit:'inside',withoutEnlargement:true}).jpeg().toBuffer();return {type:'image',source:{type:'base64',media_type:'image/jpeg',data:bytes.toString('base64')}};}};
const usage={input_tokens:100,output_tokens:100,cache_creation_input_tokens:0,cache_read_input_tokens:0};
const tool=(name,input,id)=>({type:'tool_use',name,input,id,caller:{type:'direct'}}),answer=content=>({id:'mock-'+calls,type:'message',role:'assistant',model:'claude-opus-5-5',stop_reason:'tool_use',stop_sequence:null,content,usage});
const model={count:async()=>6000,final:async request=>{
  calls++;const source=(await store.ownSources(activeId)).find(s=>s.page===1);assert.ok(source);
  const old=(await store.drafts.getOwn(activeId)).draft.project.layoutImages.find(x=>x.number==='401');
  if(officeRecut){assert.match(JSON.stringify(request.messages.at(-1)),/ბინა მთლიანად არ ჩანს/);const cut=(await store.getCuts(activeId)).value.cuts.find(c=>c.input.number==='403');return answer([tool('cut_page_picture',{...cut.input,replace_image:cut.url,box:boxes[403]},'office-recut-403')]);}
  return answer([401,402,403,404].map(n=>tool('cut_page_picture',{source_id:source.id,purpose:'drawing',box:boxes[n]??proof[0].box,block:'',number:String(n),printed_label:String(n),areaSqm:{401:56.1,402:77.2,403:39.5,404:55.6}[n],...(n===401&&old?{replace_image:old.image}:{})},`draw-${calls}-${n}`)));
}};
const reviewer={count:async request=>{assert.equal(request.messages.at(-1).content.filter(b=>b.type==='image').length,officeRecut?1:4);return 6000;},final:async request=>{
  checks++;const targets=request.messages.at(-1).content.filter(b=>b.type==='text'&&b.text.startsWith('{')).map(b=>JSON.parse(b.text));
  return answer([tool('review_picture_cuts',{verdicts:targets.map((c,i)=>({cut_id:c.cut_id,verdict:officeRecut?'ok':['recut','ok','doubtful','remove'][i],reason:officeRecut?'სურათი სრულად ჩანს':['ბინა მთლიანად არ ჩანს','ბინა და ნომერი სრულად ჩანს','დაბეჭდილი ნომერი გადასამოწმებელია','სხვა სურათია'][i],...(!officeRecut&&i===0?{box:proof[1].box}:{})}))},'review-'+checks)]);
}};
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),json=(v,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(v)});
  if(url.origin===base&&url.pathname==='/api/admin/assistant'){
    const b=req.method()==='POST'?req.postDataJSON():null;requests.push(b?.action??'get');
    if(!b)return json(url.searchParams.has('id')?await store.snapshot(url.searchParams.get('id')):{conversations:await store.listConversations(),defaultCeiling:4});
    if(b.action==='cleanup')return json(await store.cleanupCuts(undefined,assets));
    if(b.action==='create'){
      const type=mode==='vip'?'authenticated':'upload',mainId='base-main-'+mode,oldId='base-401-'+mode;
      media.set(mainId,{url:imageUrl(mainId,type),type,bytes:mainPhoto});media.set(oldId,{url:imageUrl(oldId,type),type,bytes:before});
      const project=parseProjectDoc('cinema-fixture-'+mode,{name:'Cinema City',developer:'NEXT',visibility:mode,location:{ka:'ბათუმი'},district:{ka:'ცენტრი'},image:imageUrl(mainId,type),layoutImages:[{image:imageUrl(oldId,type),areaSqm:56.1,block:'',number:'401'}]});
      net.put('projects/'+project.slug,project);
      const created=await store.create({slug:project.slug,kind:'edit'});activeId=created.stored.draft.id;return json(created);
    }
    activeId=b.id;
    if(b.action==='stage'){const {text,...source}=await stageSource(store,{upload:async()=>`file_mock_${++files}`},b.id,b.source,(await store.drafts.getOwn(b.id)).draft.project.visibility);void text;return json({source});}
    if(b.action==='turn'){const {action,...payload}=b;void action;const events=[];await runTurn(payload,store,model,e=>events.push(e),AbortSignal.timeout(30000));return route.fulfill({contentType:'application/x-ndjson',body:events.map(e=>JSON.stringify(e)+'\n').join('')});}
    if(b.action==='picture_check'){const {action,...payload}=b;void action;return json(await runPictureCheck(payload,store,reviewer,AbortSignal.timeout(30000),assets));}
    if(b.action==='cut_sync')return json(await store.syncCuts(b.id,b.history));
    if(b.action==='cut_ticket')return json(await store.ticketCut(b.id,b.cutId,b.updateTime,assets));
    if(b.action==='cut_finish')return json(await store.finishCut(b.id,b.cutId,b.updateTime,b.history,{skip:b.skip,recover:b.recover,upload:b.upload},assets));
    if(b.action==='cut_cleanup')return json(await store.cleanupCuts(b.id,assets));
    if(b.action==='drawing')return json({stored:await store.drafts.confirmDrawing(b.id,b.updateTime,b.drawing)});
    if(b.action==='drawings_confirm')return json({stored:await store.confirmPictures(b.id,b.updateTime,b.drawings,b.badImages)});
    if(b.action==='picture_remove')return json({stored:await store.removePicture(b.id,b.updateTime,b.image)});
    throw new Error('Unexpected assistant action '+b.action);
  }
  if(url.origin===base&&url.pathname==='/api/cloudinary/preview'){const a=[...media.values()].find(a=>a.url===req.postDataJSON().source);assert.ok(a);return route.fulfill({contentType:'image/jpeg',body:a.bytes});}
  if(url.origin===base&&url.pathname.startsWith('/api/')&&url.pathname!=='/api/pdf-worker')throw new Error('Unexpected local API '+url.pathname);
  if(url.origin===base)return route.continue();
  if(url.hostname==='identitytoolkit.googleapis.com')return json({users:[{localId:'qa-broker',email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
  if(url.hostname==='firestore.googleapis.com')return json({fields:{}});
  if(url.hostname==='api.cloudinary.com'){
    const body=req.postDataBuffer(),boundary=req.headers()['content-type'].split('boundary=')[1];
    const field=name=>{const m=Buffer.from(`name="${name}"\r\n\r\n`),start=body.indexOf(m)+m.length;assert.ok(start>=m.length);return body.subarray(start,body.indexOf(Buffer.from('\r\n--'+boundary),start)).toString();};
    const id=field('public_id'),type=field('type'),m=Buffer.from('Content-Type: image/jpeg\r\n\r\n'),start=body.indexOf(m)+m.length,bytes=body.subarray(start,body.indexOf(Buffer.from('\r\n--'+boundary),start));
    assert.equal(field('overwrite'),'false');assert.equal(bytes[0],255);uploads++;media.set(id,{url:imageUrl(id,type),type,bytes});
    return json({secure_url:imageUrl(id,type),public_id:id,version:1,signature:createHash('sha1').update(`public_id=${id}&version=1mock-secret`).digest('hex')});
  }
  if(url.hostname==='res.cloudinary.com'){const a=[...media.values()].find(a=>a.url===req.url());assert.ok(a);assert.equal(a.type,'upload');return route.fulfill({contentType:'image/jpeg',body:a.bytes});}
  throw new Error('External traffic blocked: '+url.hostname);
});
const page=await context.newPage();page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
const idle=()=>page.waitForFunction(()=>{const input=document.querySelector('textarea[aria-label="შეტყობინება"]');return input&&!input.disabled;});
const send=async text=>{await page.getByLabel('შეტყობინება',{exact:true}).fill(text);await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();};
const pair=async(name,target='[data-picture-grid]')=>{
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    if(width===390&&target)await page.getByRole('button',{name:'პროექტი',exact:true}).click();
    const scope=width===390&&target?page.getByRole('dialog',{name:'პროექტი',exact:true}):page;
    if(target){const grid=scope.locator(target).first();await grid.evaluate(e=>{if(e.tagName==='DETAILS')e.open=true;e.scrollIntoView({block:'start'});});}
    await page.screenshot({path:`${output}/assistant-2e-${name}-${width}.png`});screenshots.push(`assistant-2e-${name}-${width}.png`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===390&&target)await scope.getByRole('button',{name:'დახურვა',exact:true}).click();
  }
  await page.setViewportSize({width:1440,height:1000});
};
try{
  await page.goto(base+'/admin/login');
  await page.evaluate(async publicKey=>{
    const uid='qa-broker',jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:`firebase:authUser:${publicKey}:address-realty`,value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock auth failed'));};});
  },publicKey);
  await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  const attach=async()=>{await page.locator('input[type=file]').setInputFiles('C:/Users/admin/Desktop/Cinema City/Cinema City Price List.pdf');await page.getByLabel('Cinema City Price List.pdf: მოცილება').waitFor();};
  await attach();await send('ნახაზები დაამატეთ.');await page.getByText('სურათების შემოწმება დასრულდა. შედეგები შეთავაზებაში ნახეთ.',{exact:true}).waitFor();await idle();
  assert.equal(calls,1);assert.equal(checks,1);assert.equal(uploads,5);
  const publicId=activeId,r=await store.snapshot(activeId);assert.equal(r.cuts.filter(c=>c.recutOf).length,1);assert.equal(r.stored.draft.project.layoutImages.length,3);
  const panel=page.locator('aside').last();for(const label of ['შემოწმებულია','ხელახლა ამოჭრილი','გადასამოწმებელი','შეუმოწმებელი'])assert.ok(await panel.getByText(label,{exact:true}).count());
  await pair('grid');await pair('grid-lower','[data-picture="401"]');
  await pair('bulk','[data-picture-grid] > button');
  await panel.getByRole('button',{name:'ვადასტურებ ნომრებს 2 ნახაზზე',exact:true}).click();await idle();assert.equal((await store.snapshot(activeId)).stored.draft.drawingConfirmations.filter(f=>f.confirmed).length,2);
  await pair('confirmed','[data-picture="401"]');
  const bad=panel.locator('[data-picture="403"]');await bad.getByRole('button',{name:'ცუდია',exact:true}).click();await pair('bad','[data-picture="403"]');await pair('composed','[data-picture-message]');
  const message=await panel.locator('[data-picture-message]').innerText();assert.match(message,/403/);assert.match(message,/ბინა მთლიანად არ ჩანს/);
  officeRecut=true;await panel.getByRole('button',{name:'ხელახლა ამოჭრა (1)',exact:true}).click();await idle();assert.equal(calls,2);assert.equal(checks,2);assert.equal(uploads,6);assert.ok(await page.getByText(message,{exact:true}).count());await pair('chat-message',null);
  await page.reload();await idle();assert.equal(checks,2);assert.equal(calls,2);
  await panel.locator('[data-picture="403"]').getByRole('button',{name:'წაშლა',exact:true}).click();await idle();assert.equal((await store.snapshot(publicId)).stored.draft.project.layoutImages.length,2);assert.equal(checks,2);
  mode='vip';officeRecut=false;await page.locator('nav[aria-label="საუბრები"]:visible').getByRole('button',{name:'ახალი საუბარი',exact:true}).click();await attach();await send('VIP ნახაზები დაამატეთ.');await page.getByText('სურათების შემოწმება დასრულდა. შედეგები შეთავაზებაში ნახეთ.',{exact:true}).waitFor();await idle();await pair('vip','[data-picture="401"]');
  await panel.getByRole('button',{name:'401: გადიდება',exact:true}).click();await page.getByRole('dialog',{name:'401',exact:true}).waitFor();await page.screenshot({path:output+'/assistant-2e-large-1440.png'});await page.getByRole('dialog',{name:'401',exact:true}).getByRole('button',{name:'დახურვა',exact:true}).click();
  assert.equal(checks,3);assert.deepEqual(errors,[]);
  const result={mockedOnly:true,calls,checks,uploads,screenshots,automaticCheckOnce:true,recutsNeverRechecked:true,reloadNoPaidRetry:true,bulkExcludesDoubtfulAndUnchecked:true,individualConfirmationPreserved:true,freeRemoval:true,composedOfficeMessage:message,vipProtected:true,phoneOverflow:false,errors};
  await writeFile(output+'/assistant-2e-browser-result.json',JSON.stringify(result,null,2));console.log('Stage 2e browser proof passed: '+JSON.stringify({calls,checks,uploads,screenshots:screenshots.length+1,errors}));
}catch(e){await page.screenshot({path:output+'/assistant-2e-failure.png'});await writeFile(output+'/assistant-2e-failure.json',JSON.stringify({error:e.message,requests,calls,checks,uploads,errors,text:await page.locator('body').innerText()},null,2));throw e;}
finally{await browser.close();net.restore();}
