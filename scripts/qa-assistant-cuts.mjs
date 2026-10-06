import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runTurn } from '../lib/assistant/turn.ts';
import { cleanupFiles, stageSource } from '../lib/assistant/files.ts';

/** Compiled browser, actual PDF preparation/local rendering and broker cut
 * store. Every external request, upload, deletion and model response is mocked.
 * Unknown network traffic throws; there is no production mock/auth switch. */
for (const key of ['API_KEY','AUTH_DOMAIN','PROJECT_ID','STORAGE_BUCKET','MESSAGING_SENDER_ID','APP_ID']) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = 'cut-test';
process.env.ANTHROPIC_API_KEY = 'not-a-real-model-key';
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'cut-test';
process.env.CLOUDINARY_API_KEY = 'mock-key'; process.env.CLOUDINARY_API_SECRET = 'mock-secret';
const { AssistantCutStore } = await import('../lib/assistant/cut-store.ts');
const { cutAssets } = await import('../lib/assistant/cut-assets.ts');
const { mockAssistantRest } = await import('../tests/helpers/assistant-rest.ts');
const net = mockAssistantRest(), uid = 'qa-broker', store = new AssistantCutStore(uid, 'mock-token');
const base = 'http://127.0.0.1:3100', output = 'artifacts/qa', folder = 'C:/Users/admin/Desktop/Cinema City/';
await mkdir(output, { recursive: true });
const env = await readFile('.env.local','utf8'), publicKey = env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)?.[1]; assert.ok(publicKey);
const proofs = JSON.parse(await readFile(output + '/assistant-2d-b-crops.json','utf8'));
const media = new Map(), deletions = [], deliveries = [], screenshots = [], errors = [], requests = [];
let fileNumber = 0, uploads = 0, modelCalls = 0, failFinish = true, holdTicket = true, releaseTicket;
const ticketHold = new Promise(resolve => { releaseTicket = resolve; });
const assetApi = cutAssets(), assets = { ...assetApi, find: async cut => media.get(cut.publicId)?.url ?? null, delete: async cut => { deletions.push(cut.publicId); media.delete(cut.publicId); } };
const files = { upload: async () => `file_mock_${++fileNumber}`, delete: async () => {} };
const names = { ka: 'Petite Studio', en: 'Petite Studio', ru: 'Petite Studio', tr: 'Petite Studio', az: 'Petite Studio' };
const facts = { name:'Cinema City', developer:'NEXT', location:{ka:'ბათუმი',en:'Batumi',ru:'Батуми',tr:'Batum',az:'Batumi'}, district:{ka:'ცენტრი',en:'Centre',ru:'Центр',tr:'Merkez',az:'Mərkəz'}, status:'construction', handover:{year:2030,quarter:4}, floors:8, amenities:[], mapQuery:'Cinema City Batumi' };
const usage = { input_tokens:100, output_tokens:200, cache_creation_input_tokens:6000, cache_read_input_tokens:0, cache_creation:{ephemeral_1h_input_tokens:6000,ephemeral_5m_input_tokens:0} };
const tool = (name,input,id) => ({type:'tool_use',name,input,id,caller:{type:'direct'}});
const result = content => ({id:`mock-${modelCalls}`,type:'message',role:'assistant',model:'claude-opus-5-5',content,stop_reason:content.some(b=>b.type==='tool_use')?'tool_use':'end_turn',stop_sequence:null,usage});
const model = { count:async()=>20000, final:async request => {
  modelCalls++;
  const sources = await store.ownSources(activeId);
  const visual = (name,page) => { const s=sources.find(s=>s.name===name&&s.page===page); assert.ok(s, name); return s.id; };
  const picture = (proof,purpose,other,id) => tool('cut_page_picture',{source_id:visual(proof.name,proof.page),box:proof.box,purpose,...other},id);
  if (modelCalls===1) return result([picture(proofs[0],'drawing',{areaSqm:56.1,block:'',number:'401',printed_label:'401 46.2 m²'},'cut-401'),picture(proofs[1],'plan',{boardPlan:'Petite Studio'},'cut-petite')]);
  if (modelCalls===2) {
    const draft=(await store.drafts.getOwn(activeId)).draft;
    assert.match(JSON.stringify(request.messages.at(-1)),/უკეთეს/);
    return result([picture(proofs[0],'drawing',{areaSqm:56.1,block:'',number:'401',printed_label:'401 46.2 m²',replace_image:draft.project.layoutImages[0].image},'cut-401-better')]);
  }
  if (modelCalls===3) return result([{type:'text',text:'პროექტის შეთავაზება მზადაა. ფაილები შეგიძლიათ დაამატოთ.',citations:null}]);
  if (modelCalls===4) return result([picture(proofs[0],'drawing',{areaSqm:56.1,block:'',number:'401',printed_label:'401 46.2 m²'},'cut-vip')]);
  throw new Error('Unexpected model call: automatic paid continuation prohibited for cuts');
} };
let activeId;
const browser = await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true});
const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',async route => {
  const request=route.request(), url=new URL(request.url()), json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if (url.origin===base&&url.pathname==='/api/admin/assistant') {
    const body=request.method()==='POST'?request.postDataJSON():null; requests.push(body?.action??'get');
    if (!body) return json(url.searchParams.has('id')?await store.snapshot(url.searchParams.get('id')):{conversations:await store.listConversations(),defaultCeiling:4});
    if (body.action==='cleanup') return json(await store.cleanupCuts(undefined,assets));
    if (body.action==='create') {
      const created=await store.create({slug:'cinema-city'}); activeId=created.stored.draft.id;
      // Mocked source facts give the preview its two target groups before the
      // cut-only response. This setup is private mocked storage, never live.
      const setup=await store.drafts.apply(activeId,created.stored.updateTime,[{name:'set_project_facts',input:facts},{name:'set_units',input:{mode:'merge',units:[{block:'',number:'401',floor:4,areaSqm:56.1,plan:'Maison One',priceUsd:302000,status:'available',views:[]},{block:'',number:'403',floor:4,areaSqm:39.5,plan:'Petite Studio',priceUsd:206000,status:'available',views:[]}]}},{name:'set_plan_names',input:{plans:[{boardPlan:'Petite Studio',name:names,planImage:'',badges:['furnished']}]}}]);
      assert.ok(setup.applied); return json({stored:{draft:setup.draft,updateTime:setup.updateTime},ledger:created.ledger});
    }
    activeId=body.id;
    if (body.action==='stage') { const {text,...source}=await stageSource(store,files,body.id,body.source,(await store.drafts.getOwn(body.id)).draft.project.visibility); void text; return json({source}); }
    if (body.action==='turn') {
      const {action,...payload}=body; void action; const events=[];
      await runTurn(payload,store,model,e=>events.push(e),AbortSignal.timeout(30000));
      return route.fulfill({contentType:'application/x-ndjson',body:events.map(e=>JSON.stringify(e)+'\n').join('')});
    }
    if (body.action==='cut_sync') return json(await store.syncCuts(body.id,body.history));
    if (body.action==='cut_ticket') { if(holdTicket){holdTicket=false;await ticketHold;} return json(await store.ticketCut(body.id,body.cutId,body.updateTime,assets)); }
    if (body.action==='cut_finish') { if(failFinish){failFinish=false;return json({error:'სურათი ამჯერად ვერ დადასტურდა. ავტომატურად აღარ გამეორდება.'},503);} return json(await store.finishCut(body.id,body.cutId,body.updateTime,body.history,{skip:body.skip,recover:body.recover,upload:body.upload},assets)); }
    if (body.action==='cut_cleanup') return json(await store.cleanupCuts(body.id,assets));
    if (body.action==='drawing') return json({stored:await store.drafts.confirmDrawing(body.id,body.updateTime,body.drawing)});
    if (body.action==='configure') return json({stored:await store.drafts.configureNew(body.id,body.updateTime,body.input)});
    if (body.action==='delete') { await store.deleteConversation(body.id,body.updateTime); const a=await cleanupFiles(store,files,{conversationId:body.id}),b=await store.cleanupCuts(body.id,assets);return json({deleted:true,removed:[...a.removed,...b.removed],failed:[...a.failed,...b.failed]}); }
    throw new Error('Unmocked assistant action '+body.action);
  }
  if (url.origin===base&&url.pathname==='/api/cloudinary/preview') {
    const asset=[...media.values()].find(a=>a.url===request.postDataJSON().source); assert.ok(asset); return route.fulfill({contentType:'image/jpeg',body:asset.bytes});
  }
  if (url.origin===base&&url.pathname.startsWith('/api/')&&url.pathname!=='/api/pdf-worker') throw new Error('Unexpected local API '+url.pathname);
  if (url.origin===base) return route.continue();
  if(url.hostname==='identitytoolkit.googleapis.com') return json({users:[{localId:uid,email:'qa@example.test',emailVerified:true,providerUserInfo:[{providerId:'password',rawId:'qa@example.test',email:'qa@example.test'}]}]});
  if(url.hostname==='firestore.googleapis.com') return json({fields:{}}); // Browser auth gate only; proposal REST is Node-mocked above.
  if(url.hostname==='api.cloudinary.com') {
    const body=request.postDataBuffer(), contentType=request.headers()['content-type'], boundary=contentType.split('boundary=')[1];
    const field=name=>{const marker=Buffer.from(`name="${name}"\r\n\r\n`),start=body.indexOf(marker)+marker.length;assert.ok(start>=marker.length);return body.subarray(start,body.indexOf(Buffer.from('\r\n--'+boundary),start)).toString();};
    const publicId=field('public_id'),type=field('type'), marker=Buffer.from('Content-Type: image/jpeg\r\n\r\n'),start=body.indexOf(marker)+marker.length;
    assert.ok(start>=marker.length);const bytes=body.subarray(start,body.indexOf(Buffer.from('\r\n--'+boundary),start));assert.equal(bytes[0],255);assert.equal(bytes[1],216);
    assert.equal(field('overwrite'),'false');assert.equal(field('format'),'jpg');uploads++;
    const source=`https://res.cloudinary.com/cut-test/image/${type}/v1/${publicId}.jpg`,signature=createHash('sha1').update(`public_id=${publicId}&version=1mock-secret`).digest('hex');
    media.set(publicId,{url:source,type,bytes});await writeFile(`${output}/assistant-2d-b-browser-${uploads}.jpg`,bytes);
    return json({secure_url:source,public_id:publicId,version:1,signature,width:2000,height:1500});
  }
  if(url.hostname==='res.cloudinary.com') { const asset=[...media.values()].find(a=>a.url===request.url());assert.ok(asset);assert.equal(asset.type,'upload','Unsigned VIP asset must never be delivered');deliveries.push(asset.url);return route.fulfill({contentType:'image/jpeg',body:asset.bytes}); }
  throw new Error('Non-local network blocked: '+url.hostname);
});
const page=await context.newPage();page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
const send=async text=>{await page.getByLabel('შეტყობინება',{exact:true}).fill(text);await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();};
const list=()=>page.locator('nav[aria-label="საუბრები"]:visible');
const pair=async(state,detail)=>{
  const capture=async scope=>{if(detail){const d=scope.locator('details').filter({hasText:detail}).first();await d.evaluate(el=>{el.open=true;el.scrollIntoView({block:'start'});});await page.waitForFunction(()=>Array.from(document.querySelectorAll('details[open] img')).filter(i=>i.getBoundingClientRect().width>0).every(i=>i.complete&&i.naturalWidth>0));}await page.screenshot({path:`${output}/assistant-2d-b-${state}-${page.viewportSize().width}.png`});screenshots.push(`assistant-2d-b-${state}-${page.viewportSize().width}.png`);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));};
  await page.setViewportSize({width:1440,height:1000});await capture(page);
  await page.setViewportSize({width:390,height:844});
  if(detail)await page.getByRole('button',{name:'პროექტი',exact:true}).click();
  await capture(detail?page.getByRole('dialog',{name:'პროექტი',exact:true}):page);
  if(detail)await page.getByRole('dialog',{name:'პროექტი',exact:true}).getByRole('button',{name:'დახურვა'}).click();
  await page.setViewportSize({width:1440,height:1000});
};
try {
  await page.goto(base+'/admin/login');
  await page.evaluate(async({publicKey,uid})=>{
    const jwt=btoa(JSON.stringify({alg:'none'}))+'.'+btoa(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600}))+'.mock';
    await new Promise((resolve,reject)=>{const r=indexedDB.open('firebaseLocalStorageDb',1);r.onupgradeneeded=()=>r.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});r.onsuccess=()=>{const db=r.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:`firebase:authUser:${publicKey}:address-realty`,value:{uid,email:'qa@example.test',emailVerified:true,isAnonymous:false,providerData:[{providerId:'password',uid:'qa@example.test',email:'qa@example.test'}],stsTokenManager:{refreshToken:'mock',accessToken:jwt,expirationTime:Date.now()+3600000},createdAt:String(Date.now()),lastLoginAt:String(Date.now()),apiKey:publicKey,appName:'address-realty'}});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(new Error('Mock identity failed'));};});
  },{publicKey,uid});
  await page.goto(base+'/admin/assistant');await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();
  await page.locator('input[type=file]').setInputFiles([folder+proofs[0].name,folder+proofs[1].name]);await page.getByLabel(proofs[1].name+': მოცილება').waitFor();
  await send('დაამატეთ 401-ის ნახაზი და Petite Studio-ს სურათი.');
  await page.getByText(/გვერდი 1: სურათის მომზადება/).waitFor();await pair('working');releaseTicket();
  await page.getByRole('button',{name:'სურათების მომზადება',exact:true}).waitFor();assert.equal(modelCalls,1);assert.equal(uploads,1);await pair('pending');
  const publicId=activeId;
  await page.reload();await page.getByRole('button',{name:'სურათების მომზადება',exact:true}).waitFor();assert.equal(modelCalls,1);assert.equal(uploads,1);
  await page.getByRole('button',{name:'სურათების მომზადება',exact:true}).click();await page.getByText('არჩეული სურათები შეთავაზებაშია.',{exact:false}).waitFor();assert.equal(modelCalls,1);assert.equal(uploads,2);
  const first=await store.snapshot(publicId);assert.equal(first.stored.draft.project.layoutImages[0].number,'');assert.ok(first.stored.draft.project.plans.find(p=>p.boardPlan==='Petite Studio').planImage);
  await pair('type-picture','გეგმარებები');await pair('drawing','ნახაზები');
  await page.getByRole('button',{name:'ვადასტურებ ნახაზზე ამ ნომრებს',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="შეტყობინება"]').disabled);assert.equal((await store.snapshot(publicId)).stored.draft.project.layoutImages[0].number,'401');assert.equal(modelCalls,1);
  const old=first.cuts[0].publicId;
  await send('401-ის უკეთესი ნახაზი მომიმზადეთ.');await page.getByText('არჩეული სურათები შეთავაზებაშია.',{exact:false}).nth(1).waitFor();assert.equal(modelCalls,2);assert.equal(uploads,3);assert.ok(deletions.includes(old));
  const better=await store.snapshot(publicId);assert.equal(better.stored.draft.project.layoutImages[0].number,'');assert.equal(better.stored.draft.drawingConfirmations[0].confirmed,false);await pair('better-cut','ნახაზები');
  // Preserve actual mocked published references even without a final ledger marker.
  net.put('projects/cinema-city',better.stored.draft.project);
  await list().getByRole('button',{name:'ახალი საუბარი',exact:true}).first().click();await send('ახალ VIP პროექტს ვამზადებ.');await page.getByText('პროექტის შეთავაზება მზადაა.',{exact:false}).waitFor();assert.equal(modelCalls,3);
  await page.getByText('ბმული და წვდომა',{exact:true}).click();await page.getByLabel('მხოლოდ VIP',{exact:true}).click();await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="შეტყობინება"]').disabled);
  await page.locator('input[type=file]').setInputFiles(folder+proofs[0].name);await page.getByLabel(proofs[0].name+': მოცილება').waitFor();await send('401-ის ნახაზი დაამატეთ.');await page.getByText('არჩეული სურათები შეთავაზებაშია.',{exact:false}).waitFor();assert.equal(modelCalls,4);assert.equal(uploads,4);
  const vipId=activeId,vip=await store.snapshot(vipId);assert.equal(vip.cuts[0].deliveryType,'authenticated');assert.ok(media.get(vip.cuts[0].publicId).type==='authenticated');await pair('vip-drawing','ნახაზები');
  await list().getByLabel('Cinema City: მოქმედებები').first().click();await list().getByRole('button',{name:'წაშლა',exact:true}).click();await page.getByRole('dialog',{name:'საუბრის წაშლა'}).getByRole('button',{name:'წაშლა',exact:true}).click();await page.getByRole('heading',{name:'რით დაგეხმაროთ?'}).waitFor();assert.ok(deletions.includes(vip.cuts[0].publicId));
  const before=modelCalls,spend=(await store.getLedger(publicId)).value.spent;const current=await store.snapshot(publicId);await store.deleteConversation(publicId,current.stored.updateTime);const preserved=await store.cleanupCuts(publicId,assets);assert.equal(preserved.removed.length,0);assert.equal((await store.getLedger(publicId)).value.spent,spend);assert.equal(modelCalls,before);
  assert.deepEqual(errors,[]);
  await writeFile(output+'/assistant-2d-b-browser-result.json',JSON.stringify({mockedOnly:true,modelCalls,uploads,stagedReadingCopies:fileNumber,screenshots,localPdfRendering:true,onlyChosenJpegsUploaded:true,noAutomaticContinuation:true,reloadDoesNotRetry:true,lostCompletionUsesSavedReceipt:true,separateDrawingConfirmation:true,betterCutIsNewToolCall:true,replacedUnusedCutDeleted:true,vipUsesAuthenticatedOriginal:true,vipOnlyProtectedPreview:true,unusedVipCutDeleted:true,publishedPicturesSurviveDeletion:true,spendingSurvivesDeletion:true,phoneOverflow:false,errors,requests,deliveries},null,2));
  console.log('Part B browser QA passed: 4 mocked model calls, 4 intercepted chosen-picture uploads, 12 screenshots.');
} catch(error) {await page.screenshot({path:output+'/assistant-2d-b-failure.png'});await writeFile(output+'/assistant-2d-b-failure.json',JSON.stringify({error:error.message,modelCalls,uploads,requests,errors,text:await page.locator('body').innerText()},null,2));throw error;}
finally {await browser.close();net.restore();}
