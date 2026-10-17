import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createProjectDraft, draftToPublishable, setProjectFacts, setDraftVisibility, startEdit } from "../lib/project-draft.ts";
import { dispatchDraftTool } from "../lib/project-draft-tools.ts";
import { parseProjectDoc } from "../lib/projects.ts";
import { projectFromImportedBoard, parseLocalProjectDraft } from "../lib/project-onboarding.ts";
import { initialLedger, ConversationCeilingError, historyHash } from "../lib/assistant/budget.ts";
import { rebasedHistory, runTurn } from "../lib/assistant/turn.ts";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { lookup } from "node:dns/promises";
import { handleGoogleLink } from "../lib/assistant/google-link-route.ts";

/** Actual compiled screen, injected SDK and intercepted identity/writers.
 * No app QA mode/auth bypass ships. Non-local browser requests are fulfilled
 * here; the Node model has no SDK/network dependency. Start on port 3210:
 * node --import ./tests/loader/register.mjs scripts/qa-assistant-final.mjs
 */
const base = process.env.ASSISTANT_QA_BASE ?? "http://127.0.0.1:3210", output = process.env.ASSISTANT_QA_OUTPUT ?? "artifacts/qa", uid = "qa-broker";
// Faults happen after the mocked publication transaction succeeds. The UI
// must still refresh and retain its acknowledgement across a stale GET.
const confirmationFault = process.env.ASSISTANT_QA_CONFIRM_FAULT ?? "";
const localInput = process.env.ASSISTANT_QA_LOCAL_INPUT === "1";
const phoneConfirmation = process.env.ASSISTANT_QA_CONFIRM_PHONE === "1";
assert.ok(["", "complete", "share", "local"].includes(confirmationFault));
let confirmationFaultInjected = false;
await mkdir(output, { recursive: true });
const env = await readFile(".env.local", "utf8");
const publicKey = env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)?.[1];
assert.ok(publicKey, "Public Firebase config required by the existing auth gate");
const driveKey=env.match(/^GOOGLE_DRIVE_API_KEY\s*=\s*(.*)$/m)?.[1].trim().replace(/^["']|["']$/g,"");
if (!localInput) assert.ok(driveKey,"GOOGLE_DRIVE_API_KEY is required for the real free Drive check");
const folder="1iQ9vocuEqvjWKJ00GYaYFXXE6eDAd5M-",driveURL="https://drive.google.com/drive/folders/"+folder;
let googleRequests=0,driveListing;
// Only the fixed public-file adapter may contact real Google. Identity and
// every downstream model/storage/upload path below remain strict fixtures.
const relay=createServer(async(req,res)=>{
 try {
  assert.equal(req.url,"/api/admin/assistant/links");const chunks=[];for await(const c of req)chunks.push(c);
  const request=new Request(base+req.url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks)});
  const answer=await handleGoogleLink(request,{verify:async()=>({ok:true,uid,status:200}),key:driveKey,
   io:{resolve:host=>lookup(host,{all:true}),fetch:async(...args)=>{googleRequests++;return fetch(...args);}}});
  if(answer.ok&&JSON.parse(Buffer.concat(chunks).toString()).action==="list")driveListing=await answer.clone().json();
  res.writeHead(answer.status,Object.fromEntries(answer.headers));if(answer.body)Readable.fromWeb(answer.body).pipe(res);else res.end();
 }catch(e){res.writeHead(500);res.end(e.message);}
});await new Promise(resolve=>relay.listen(3212,"127.0.0.1",resolve));
const fixture = JSON.parse(await readFile("tests/fixtures/project-drafts/tbilisi-acres.json", "utf8"));
const { decodeFields } = await import("../lib/firebase/projects-read.ts");
const project = parseProjectDoc("tbilisi-acres", decodeFields(fixture.projects.fields));
const units = decodeFields(fixture.availability.fields).units;
const snapshot = { project, units, fileName: "mock.csv", projectUpdateTime: fixture.projects.updateTime, boardUpdateTime: fixture.availability.updateTime };
let stored, ledger, sources = [], version = 0, apiTurns = 0, projectWrites = 0, refreshRequests = 0, stageRequests = 0, staleConfirm = false, sequence = 0, exhaustNext = false, hold = null, release = null, holdAt = 2, modelCalls = 0;
const sessions = new Map(), screenshots = [];
const remember = () => { if (stored) sessions.set(stored.draft.id, { stored, ledger, sources }); };
const select = id => { const saved = sessions.get(id); assert.ok(saved?.stored); ({ stored, ledger, sources } = saved); };
const uploadAccess = [];
const calls = [], replies = [], errors = [], counts = [], mirrors = new Map(), timestamp = () => new Date().toISOString();
const revisions = new Map();
let raceShare = false;
const officeView = id => ({row:{id,ownerUid:uid,ownerName:"QA",hasTranscript:true,updateTime:revisions.get(id),spent:ledger.spent,reserved:ledger.reserved},transcript:[...(mirrors.get(id)?.values()??[])].sort((a,b)=>a.index-b.index).map(c=>({role:c.role,text:c.text,files:c.files.split("\n").filter(Boolean)}))});
const tool = (name, input, id) => ({ type: "tool_use", id, name, input, caller: { type: "direct" } });
const usage = { input_tokens: 100, output_tokens: 200, cache_creation_input_tokens: 10000, cache_read_input_tokens: 0, cache_creation: { ephemeral_1h_input_tokens: 10000, ephemeral_5m_input_tokens: 0 }, service_tier: "standard", inference_geo: null, output_tokens_details: null, server_tool_use: null };
const result = (content, stop_reason) => ({ id: "msg_qa", role: "assistant", type: "message", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage, container: null, stop_details: null, diagnostics: null });
const textReply = text => result([{ type: "text", text, citations: null }], "end_turn");
const question = "ჩაბარების კვარტალი დასაზუსტებელია. 2030 წლის მეოთხე კვარტალია?";
const store = {
  drafts: {
    getOwn: async () => structuredClone(stored),
    apply: async (_id, expected, toolCalls) => {
      assert.equal(expected, stored.updateTime);
      const outcome = await dispatchDraftTool(stored.draft, toolCalls[0], { getProject: async () => snapshot, listProjects: async () => [snapshot] });
      if (outcome.result.ok) stored = { draft: outcome.draft, updateTime: new Date(Date.now()+ ++version).toISOString() };
      return { ...stored, results: [outcome.result] };
    },
  },
  ownSources: async () => sources,
  getLedger: async () => ({ value: structuredClone(ledger), updateTime: "ledger-version" }),
  claim: async (_id, old, _version, nonce, reserve) => { ledger = { ...old, calls: old.calls + 1, reserved: old.reserved + reserve, pending: nonce, pendingAt: Date.now() }; return { value: structuredClone(ledger), updateTime: "claimed" }; },
  putLedger: async (_id, value) => { ledger = value; return { value: structuredClone(ledger), updateTime: "settled" }; },
};
const model = { count: async request => { counts.push(structuredClone(request)); return 10200; }, final: async () => { modelCalls++; if (hold && modelCalls === holdAt) { await hold; hold = null; } assert.ok(replies.length, "A mocked reply is required; no paid API"); return replies.shift(); } };
const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
const mockPhoto = '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480"><rect width="720" height="480" fill="#e8e1d5"/><path d="M90 400V130h220v270M335 400V60h265v340" fill="#0e3a3e" opacity=".8"/><path d="M110 170h180M110 220h180M110 270h180M360 100h210M360 150h210M360 200h210M360 250h210M360 300h210" stroke="#f7f4ef" stroke-width="12"/></svg>';
await context.route("**/*", async route => {
  const request = route.request(), url = new URL(request.url());
  const json = value => route.fulfill({ contentType: "application/json", body: JSON.stringify(value) });
  // Fulfil from the isolated relay: Playwright cannot continue an HTTPS
  // production request as HTTP. No production link/upload/write route runs.
  if(url.origin===base&&url.pathname==="/api/admin/assistant/links")return route.fulfill({response:await context.request.fetch("http://127.0.0.1:3212"+url.pathname,{method:request.method(),headers:request.headers(),data:request.postDataBuffer()})});
  if (url.origin === base && url.pathname === "/api/admin/assistant") {
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    remember(); calls.push(body?.action ?? "get");
    if (!body) { if (url.searchParams.has("id")) { select(url.searchParams.get("id")); return json({ stored, ledger, sources, office:officeView(stored.draft.id) }); } return json({ conversations: [...sessions.values()].filter(r => r.stored).map(r => ({ id: r.stored.draft.id, name: r.stored.draft.project.name, updateTime: r.stored.updateTime, published: r.ledger.published === true, closed: r.ledger.closed, ownerUid:uid,ownerName:"QA owner",spent:r.ledger.spent,reserved:r.ledger.reserved,hasTranscript:true })), defaultCeiling: 4 }); }
    if (body.action === "cleanup") return json({ removed: [], failed: [] });
    if (body.action === "share") {
      if (confirmationFault === "share" && projectWrites === 1 && !confirmationFaultInjected) { confirmationFaultInjected = true; return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "საუბრის გაზიარება ვერ დასრულდა." }) }); }
      if(raceShare){raceShare=false;const chunks=mirrors.get(body.id);chunks.set(chunks.size,{index:chunks.size,role:'assistant',text:'მეორე მოწყობილობაზე საუბარი განახლდა.',files:''});revisions.set(body.id,'office-'+ ++version);}
      if(body.revision!==revisions.get(body.id))return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'საუბარი სხვა მოწყობილობაზე განახლდა. შეტყობინება შენარჩუნებულია; განაახლეთ საუბარი და ხელახლა გააგზავნეთ.'})});
      const saved=mirrors.get(body.id)??new Map();for(const chunk of body.chunks)saved.set(chunk.index,chunk);for(const index of saved.keys())if(index>=body.count)saved.delete(index);mirrors.set(body.id,saved);const revision='office-'+ ++version;revisions.set(body.id,revision);return json({shared:true,revision});
    }
    if (body.action === "create") {
      const id = `qa-conversation-${++sequence}`;
      let draft = createProjectDraft({ id, ownerUid: uid, slug: `conversation-${id}`, now: timestamp() });
      if(body.kind==='edit'){
        const previous=[...sessions.values()].find(s=>s.stored?.draft.slug===body.slug);assert.ok(previous&&projectWrites>0);
        const prepared=draftToPublishable(previous.stored.draft);draft=startEdit(draft,{project:prepared.project,units:prepared.units,fileName:'published snapshot',projectUpdateTime:timestamp(),boardUpdateTime:timestamp()}).draft;
      }
      stored = { draft, updateTime: new Date(Date.now()+ ++version).toISOString() }; ledger = initialLedger();
      if (exhaustNext) { ledger.spent = 3_999_999; exhaustNext = false; } sources = []; mirrors.set(id,new Map());revisions.set(id,'office-'+ ++version);remember();
      return json({ stored, ledger, officeShared:true });
    }
    select(body.id);
    if(body.action==='rebase'){
      assert.equal(ledger.pending,'');assert.equal(ledger.closed,false);
      const office=officeView(body.id),messages=body.historyHash===ledger.historyHash?undefined:rebasedHistory(office.transcript);
      if(messages)ledger={...ledger,historyHash:historyHash(messages),cacheTokens:0,cacheAt:0,cacheHash:'',cacheMessages:0};
      return json({stored,ledger,sources,office,...(messages?{messages}:{})});
    }
    if (body.action === "configure") { assert.equal(body.updateTime, stored.updateTime); let outcome = setProjectFacts(stored.draft, body.input.slug ? { slug: body.input.slug } : {}); if (body.input.visibility) outcome = setDraftVisibility(outcome.draft, body.input.visibility); assert.equal(outcome.result.ok, true); stored = { draft: outcome.draft, updateTime: new Date(Date.now()+ ++version).toISOString() }; return json({ stored }); }
    if (body.action === "delete") { assert.equal(body.updateTime, stored.updateTime); const removed = sources.map(s => s.id); sources = []; ledger = { ...ledger, closed: true }; sessions.set(body.id, { stored: null, ledger, sources }); stored = null; return json({ deleted: true, removed, failed: [] }); }
    if (body.action === "stage") {
      stageRequests++; const { data, ...metadata } = body.source;
      const source = { ...metadata, id: String(stageRequests).padStart(64, "0"), partId: metadata.id, fileId: metadata.kind === "text" ? null : "file_mock", text: metadata.kind === "text" ? data : undefined, hash: "0".repeat(64), createdAt: Date.now() };
      sources.push(source); return json({ source });
    }
    if (body.action === "turn") {
      apiTurns++; const { action, ...payload } = body; void action;
      const events = []; try { await runTurn(payload, store, model, e => { events.push(e); }, AbortSignal.timeout(30000)); } catch (error) { if (!(error instanceof ConversationCeilingError)) throw error; events.push({ type: "error", code: "ceiling", message: error.message }); }
      return route.fulfill({ contentType: "application/x-ndjson", body: events.map(e => JSON.stringify(e) + "\n").join("") });
    }
    if (body.action === "prepare_confirm") {
      assert.equal(body.updateTime, stored.updateTime); const prepared = draftToPublishable(stored.draft); assert.equal(prepared.problems.length, 0);
      const checked = { stored: structuredClone(stored), prepared };
      if (staleConfirm) { stored = { ...stored, draft: { ...stored.draft, project: { ...stored.draft.project, name: "Changed after review" } } }; staleConfirm = false; }
      return json(checked);
    }
    if (["complete", "confirm_edit"].includes(body.action)) {
      if (confirmationFault === "complete" && body.action === "complete" && !confirmationFaultInjected) { confirmationFaultInjected = true; return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "საუბრის დასრულება ვერ მოხერხდა." }) }); }
      if (body.action === "confirm_edit") { assert.equal(body.updateTime, stored.updateTime); projectWrites++; }
      ledger.closed = true; ledger.published = true; const removed = sources.map(s => s.id); sources = []; return json({ closed: true, applied: true, removed, failed: [] });
    }
    if (body.action === "limit") { ledger.ceiling = Math.round(body.ceiling * 1_000_000); return json({ ledger }); }
    throw new Error(`Unexpected mock action ${body.action}`);
  }
  if (url.origin === base && url.pathname === "/api/admin/drafts") return json({ results: [{ projects: [{ slug: "tbilisi-acres", name: "Tbilisi Acres" }] }] });
  if (url.origin === base && url.pathname === "/api/revalidate") { assert.ok(projectWrites > refreshRequests, "Refresh follows a successful publication"); refreshRequests++; return json({ ok: true }); }
  if (url.origin === base && url.pathname === "/api/cloudinary/sign") {
    const access = request.postDataJSON().vip ? "authenticated" : "upload"; uploadAccess.push(access);
    return json({ ok: true, ticket: { cloudName: "test", apiKey: "mock", timestamp: 123, signature: "mock", folder: "mock", deliveryType: access } });
  }
  if (url.origin === base && url.pathname === "/api/cloudinary/preview") return route.fulfill({ contentType: "image/svg+xml", body: mockPhoto });
  if (url.origin === base && url.pathname.startsWith("/api/") && url.pathname !== "/api/pdf-worker") throw new Error(`Unmocked local API ${url.pathname}`);
  if (url.origin === base) return route.continue();
  if (url.hostname === "identitytoolkit.googleapis.com") return json({ users: [{ localId: uid, email: "qa@example.test", emailVerified: true, providerUserInfo: [{ providerId: "password", rawId: "qa@example.test", email: "qa@example.test" }] }] });
  if (url.hostname === "firestore.googleapis.com") {
    const body = request.postDataJSON();
    if (url.pathname.endsWith(":batchGet")) {
      const { encodeFields } = await import("../lib/firebase/project-drafts.ts");
      return json(body.documents.map(name => {
        if (!name.includes("/projectDrafts/")) return { missing: name, readTime: timestamp() };
        const fields = encodeFields(stored.draft); fields.createdAt = { timestampValue: stored.draft.createdAt }; fields.updatedAt = { timestampValue: stored.draft.updatedAt };
        return { found: { name, fields, createTime: stored.draft.createdAt, updateTime: stored.draft.updatedAt }, readTime: timestamp() };
      }));
    }
    if (url.pathname.endsWith(":commit")) { projectWrites++; return json({ commitTime: timestamp(), writeResults: body.writes.map(() => ({ updateTime: timestamp() })) }); }
    return json({ fields: {} });
  }
  if (url.hostname === "res.cloudinary.com") return route.fulfill({ contentType: "image/svg+xml", body: mockPhoto });
  if (url.hostname === "api.cloudinary.com") return json({ secure_url: `https://res.cloudinary.com/test/image/${uploadAccess.at(-1)}/v1/mock.jpg`, width: 1, height: 1 });
  throw new Error(`Non-local network blocked: ${url.hostname}`);
});
const page = await context.newPage(); page.setDefaultTimeout(10_000); page.setDefaultNavigationTimeout(60_000); page.on("pageerror", e => errors.push(e.message));

async function shots(state, projectView = false) {
  await page.setViewportSize({ width: 1440, height: 900 });
  const confirmVisible = async () => {
    const button = page.getByRole("button", { name: stored.draft.kind === "new" ? "საიტზე განთავსება" : "ცვლილებების დადასტურება", exact: true });
    const box = await button.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= page.viewportSize().height, "Confirm stays inside the viewport");
    assert.equal(await button.evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), true, "Confirm is not covered");
  };
  if (projectView && !ledger.published) {
    for (const viewport of [{ width: 1440, height: 768 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }]) {
      await page.setViewportSize(viewport); await confirmVisible();
      const scroller = page.locator('section[aria-label="პროექტის შემოწმება"] > div').first();
      for (const end of [true, false]) { await scroller.evaluate((el, end) => { el.scrollTop = end ? el.scrollHeight : 0; }, end); await confirmVisible(); }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, state);
  if (state === "drive-picker") await page.locator('[data-link-picker] .overflow-y-auto').evaluate(el=>{el.scrollTop=0;});
  const focusPlans = async scope => scope.locator('section[aria-label="პროექტის შემოწმება"] > div').first().evaluate(el => { const details = el.querySelector('details[open]'); if (details) el.scrollTop += details.getBoundingClientRect().top - el.getBoundingClientRect().top - 16; });
  if (state === "type-pictures") await focusPlans(page);
  await page.screenshot({ path: `${output}/founder-final-${state}-1440.png` }); screenshots.push(`founder-final-${state}-1440.png`);
  await page.setViewportSize({ width: 390, height: 844 });
  if (state === "drive-picker") await page.locator('[data-link-picker] .overflow-y-auto').evaluate(el=>{el.scrollTop=0;});
  if (projectView) await page.getByRole("button", { name: "პროექტი", exact: true }).click();
  if (projectView && !ledger.published) await confirmVisible();
  if (state === "type-pictures") await page.getByRole("dialog", { name: "პროექტი", exact: true }).getByText(`გეგმარებები · ${stored.draft.project.plans.length}`, {exact:true}).click();
  if (state === "type-pictures") await focusPlans(page.getByRole("dialog", { name: "პროექტი", exact: true }));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, state);
  if (state === "ceiling") {
    const button = await page.getByRole("button", { name: "ზღვრის გაზრდა $2-ით", exact: true }).boundingBox();
    const composer = await page.getByLabel("შეტყობინება", { exact: true }).boundingBox();
    assert.ok(button && composer && button.y + button.height < composer.y, "Phone ceiling action stays above composer");
  }
  if (state === "expired-chat") {
    const warning = await page.getByText("ამ საუბრის ძველი ფაილები ასისტენტს აღარ უჩანს", { exact: false }).boundingBox();
    assert.ok(warning && warning.y >= 0 && warning.y + warning.height <= page.viewportSize().height, "File expiry is visible before a phone send");
    assert.equal(await page.getByLabel("შეტყობინება", { exact: true }).isDisabled(), false);
  }
  if(state==='device-conflict')await page.getByText('საუბარი სხვა მოწყობილობაზე განახლდა.',{exact:false}).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/founder-final-${state}-390.png` }); screenshots.push(`founder-final-${state}-390.png`);
  if (projectView) await page.getByRole("dialog", { name: "პროექტი", exact: true }).getByRole("button", { name: "დახურვა" }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });
}
const send = async text => { await page.getByLabel("შეტყობინება", { exact: true }).fill(text); await page.getByRole("button", { name: "გაგზავნა", exact: true }).click(); };
const list = () => page.locator('nav[aria-label="საუბრები"]:visible');
const newChat = async () => list().getByRole("button", { name: "ახალი საუბარი", exact: true }).first().click();
const deleteMenu = async name => { await list().getByLabel(name + ": მოქმედებები").click(); await list().getByRole("button", { name: "წაშლა", exact: true }).click(); };
try {
  await page.goto(base + "/admin/login");
  await page.evaluate(async ({ publicKey, uid }) => {
    const jwt = btoa(JSON.stringify({ alg: "none" })) + "." + btoa(JSON.stringify({ sub: uid, user_id: uid, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })) + ".mock";
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("firebaseLocalStorageDb", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction("firebaseLocalStorage", "readwrite");
        tx.objectStore("firebaseLocalStorage").put({ fbase_key: `firebase:authUser:${publicKey}:address-realty`, value: { uid, email: "qa@example.test", emailVerified: true, isAnonymous: false, displayName: "QA Broker", providerData: [{ providerId: "password", uid: "qa@example.test", displayName: "QA Broker", email: "qa@example.test", phoneNumber: null, photoURL: null }], stsTokenManager: { refreshToken: "mock-refresh", accessToken: jwt, expirationTime: Date.now() + 3600000 }, createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey: publicKey, appName: "address-realty" } });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(new Error("Mock identity failed"));
      };
    });
  }, { publicKey, uid });
  await page.goto(base + "/admin/assistant"); await page.getByRole("heading", { name: "რით დაგეხმაროთ?" }).waitFor();
  assert.equal(await page.getByLabel("ბმულის ბოლო ნაწილი", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "საუბრის დახურვა" }).count(), 0);
  await shots("empty");
  const beforeHelp = { apiTurns, modelCalls, projectWrites };
  await page.getByRole("button", { name: "როგორ მუშაობს", exact: true }).click();
  const help = page.getByRole("dialog", { name: "როგორ მუშაობს", exact: true });
  await help.waitFor();
  assert.equal(await help.locator("ol").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), true, "Guide fits one laptop screen");
  assert.ok((await help.innerText()).includes("უახლესი ფასების სია"));
  assert.ok((await help.innerText()).includes("მიუწვდომელი:"));
  await shots("help");
  await help.getByRole("button", { name: "დახურვა", exact: true }).click();
  assert.deepEqual({ apiTurns, modelCalls, projectWrites }, beforeHelp, "Help never starts reading or writes");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "საუბრების მენიუ", exact: true }).click();
  await page.getByRole("dialog", { name: "საუბრები", exact: true }).getByRole("button", { name: "ახალი საუბარი", exact: true }).click();
  assert.equal(sessions.size, 0); await page.setViewportSize({ width: 1440, height: 1000 });
  const file = { name: "Mock prices.csv", mimeType: "text/csv", buffer: Buffer.from("number,area,price\n07,55,110000\n08,60,120000\n") };
  await page.locator('input[type="file"]').setInputFiles(file); await page.getByLabel("Mock prices.csv: მოცილება").waitFor();
  await page.getByLabel("Mock prices.csv: მოცილება").click(); assert.equal(await page.getByText("Mock prices.csv", { exact: true }).count(), 0); assert.equal(sessions.size, 0); assert.equal(stageRequests, 0);
  const driveNames = localInput ? ["Local confirmation prices.csv"] : ["Cinema City Price List.pdf"];
  if (localInput) {
    await page.locator('input[type="file"]').setInputFiles({ ...file, name: driveNames[0] });
    await page.getByLabel(driveNames[0] + ": მოცილება", { exact: true }).waitFor();
  } else {
  await page.getByLabel("შეტყობინება",{exact:true}).evaluate((el,url)=>{el.focus();const data=new DataTransfer();data.setData("text/plain",url);el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true}));},driveURL);
  await page.getByRole("heading",{name:"CINEMA CITY BY NEXT",exact:true}).waitFor({timeout:60000});
  const picker=page.locator("[data-link-picker]");await picker.getByText("Brochure",{exact:true}).click();await picker.getByText("Price List Cinema City",{exact:true}).click();assert.ok(await picker.getByRole("checkbox",{name:"Brochure. Cinema City by NEXT.pdf",exact:true}).isDisabled());
  for(const box of await picker.getByRole("checkbox").all())if(await box.isChecked()&&!await box.isDisabled())await box.uncheck();
  for(const name of driveNames)await picker.getByRole("checkbox",{name,exact:true}).check();
  await shots("drive-picker");await picker.getByRole("button",{name:"არჩეული ფაილების დამატება",exact:true}).click();
  for(const name of driveNames)await page.getByLabel(name+": მოცილება",{exact:true}).waitFor({timeout:120000});
  // Completing the selected downloads closes the picker automatically.
  await picker.waitFor({state:"detached"});
  }
  await page.getByLabel("შეტყობინება",{exact:true}).fill("Cinema City-ის ახალი პროექტის შეთავაზება მოამზადეთ. "+(localInput ? "" : driveURL));await shots("files");
  const p = { ...project, slug: "cinema-city", name: "Cinema City", motion: null };
  replies.push(result([
    tool("set_project_facts", { slug: p.slug, name: p.name, developer: p.developer, location: p.location, district: p.district, status: p.status, floors: p.floors, amenities: p.amenities, mapQuery: p.mapQuery, parking: { spaces: 100, areaSqm: 18, priceUsd: 22000 } }, "facts"),
    tool("set_texts", { about: p.about, highlight: p.highlight, imageAlt: p.imageAlt }, "texts"),
    tool("set_units", { mode: "replace", units, sourceFiles: driveNames }, "units"),
    tool("set_plan_names", { plans: p.plans.map(plan => ({ boardPlan: plan.boardPlan, name: plan.name, planImage: plan.planImage, badges: plan.badges, id: plan.id })) }, "plans"),
    tool("add_photos", { photos: p.gallery, main: p.image }, "photos"), tool("ask_office", { id: "handover", question }, "question"),
  ], "tool_use"), textReply("ფაილების მონაცემებით პროექტის შეთავაზება მზადაა.\n" + question + "\n1. " + question));
  hold = new Promise(resolve => { release = resolve; });
  await page.getByRole("button", { name: "გაგზავნა", exact: true }).click(); await page.getByText("ფასების სია წაკითხულია", { exact: true }).waitFor(); await page.getByText("ბინები შემოწმებულია", { exact: true }).waitFor(); await page.getByText("შედეგების შეჯამება", { exact: true }).waitFor(); await page.getByText("ჩვეულებრივ 1-3 წუთს გრძელდება", { exact: false }).waitFor(); await shots("working"); release();
  await page.getByText("ფაილების მონაცემებით პროექტის შეთავაზება მზადაა.", { exact: false }).waitFor();
  const shownReply = await page.locator('p.whitespace-pre-wrap').allTextContents();
  assert.equal(shownReply.join("\n").split(question).length - 1, 1);
  assert.equal(stored.draft.project.gallery.some(photo => photo.src === stored.draft.project.image), false);
  assert.ok(stored.draft.project.pricePerSqmUsd > 0); assert.equal(stored.draft.project.parking.spaces, 100);
  assert.equal(await page.getByRole("button", { name: "საიტზე განთავსება", exact: true }).isDisabled(), false); await shots("new-preview", true);
  await page.getByText(`გეგმარებები · ${stored.draft.project.plans.length}`, {exact:true}).click();
  await shots("type-pictures", true);
  await page.getByRole("button", { name: "საიტზე განთავსება", exact: true }).click(); await page.getByRole("dialog", { name: "დასასრულებელია" }).waitFor(); await shots("blocked"); assert.equal(projectWrites, 0);
  await page.getByRole("button", { name: "ჩატში დაბრუნება", exact: true }).click();
  const beforeReload = apiTurns; await page.reload(); await page.getByText("ფაილების მონაცემებით პროექტის შეთავაზება მზადაა.", { exact: false }).waitFor(); assert.equal(apiTurns, beforeReload);
  await page.getByText("ბმული და წვდომა", { exact: true }).click(); await page.getByLabel("ბმულის ბოლო ნაწილი", { exact: true }).fill("cinema-city-review");
  await Promise.all([page.waitForResponse(r => r.url().endsWith("/api/admin/assistant") && r.request().postDataJSON()?.action === "configure"), page.getByRole("button", { name: "ბმულის შეცვლა", exact: true }).click()]);
  assert.equal(stored.draft.slug, "cinema-city-review");
  const answer = "დიახ, 2030 წლის მეოთხე კვარტალია.";
  const beforeAnswerCalls=modelCalls;
  assert.equal(await page.getByLabel('პასუხი: '+question,{exact:true}).count(),0);
  replies.push(result([tool('resolve_question',{id:'handover',answer},'answer'),tool("set_project_facts", { handover: { year: 2030, quarter: 4 } }, "handover")], "tool_use"), textReply("პროექტის შეთავაზება შეგიძლიათ გადაამოწმოთ და დაადასტუროთ."));
  await send('გთხოვთ ჩაწეროთ: '+answer+' შემდეგ მაჩვენეთ პროექტი.'); await page.getByText("პროექტის შეთავაზება შეგიძლიათ გადაამოწმოთ", { exact: false }).waitFor();
  assert.equal(modelCalls,beforeAnswerCalls+2);assert.equal(stored.draft.questions.find(q=>q.id==='handover').answer,answer);
  assert.equal(stored.draft.project.handover.year,2030);assert.ok(counts.some(request=>JSON.stringify(request).includes(answer)));
  // A second device has the office transcript and current proposal, but no
  // local SDK history or originals. Opening must not mirror an empty history.
  const beforeDeviceCalls=modelCalls, deviceId=stored.draft.id, beforeDeviceSpend=ledger.spent;
  await page.evaluate(id=>new Promise((resolve,reject)=>{const r=indexedDB.open('adress-assistant',1);r.onsuccess=()=>{const tx=r.result.transaction('conversations','readwrite');tx.objectStore('conversations').delete(id);tx.oncomplete=()=>{r.result.close();resolve();};tx.onerror=reject;};r.onerror=reject;}),deviceId);
  await page.reload();await page.getByText('ამ მოწყობილობაზე ადრინდელი ფაილები არ არის.',{exact:false}).waitFor();
  assert.equal(modelCalls,beforeDeviceCalls);assert.equal(ledger.spent,beforeDeviceSpend);
  replies.push(textReply('მიმდინარე შეთავაზებიდან საუბარი გაგრძელდა.'));
  await send('მიმდინარე შეთავაზებიდან გააგრძელეთ.');await page.getByText('მიმდინარე შეთავაზებიდან საუბარი გაგრძელდა.',{exact:true}).waitFor();
  assert.equal(modelCalls,beforeDeviceCalls+1);assert.match(JSON.stringify(counts.at(-1)),/continued from another device/);await shots('another-device',true);
  const beforeRaceCalls=modelCalls,beforeRaceSpend=ledger.spent,raceText='ეს შეტყობინება უნდა შენარჩუნდეს.';raceShare=true;
  await page.setViewportSize({width:390,height:844});
  await send(raceText);await page.getByText('საუბარი სხვა მოწყობილობაზე განახლდა.',{exact:false}).waitFor();
  assert.equal(modelCalls,beforeRaceCalls);assert.equal(ledger.spent,beforeRaceSpend);assert.equal(await page.getByLabel('შეტყობინება',{exact:true}).inputValue(),raceText);
  const conflictBox=await page.getByText('საუბარი სხვა მოწყობილობაზე განახლდა.',{exact:false}).boundingBox();assert.ok(conflictBox&&conflictBox.y>=0&&conflictBox.y+conflictBox.height<844,'Phone conflict notice stays visible above the saved message');
  await shots('device-conflict');replies.push(textReply('შენარჩუნებული შეტყობინება მიღებულია.'));
  await page.getByRole('button',{name:'გაგზავნა',exact:true}).click();await page.getByText('შენარჩუნებული შეტყობინება მიღებულია.',{exact:true}).waitFor();assert.equal(modelCalls,beforeRaceCalls+1);
  const before = structuredClone(stored); staleConfirm = true; await page.getByRole("button", { name: "საიტზე განთავსება", exact: true }).click(); await page.getByText("პროექტის შეთავაზება შეიცვალა.", { exact: false }).waitFor(); assert.equal(projectWrites, 0); stored = before; remember();
  if (confirmationFault === "local") await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(value, ...args) {
      if (this.name === "conversations" && value.ledger?.published && !window.__confirmationWriteFailed) {
        window.__confirmationWriteFailed = true; throw new DOMException("Injected local write refusal", "QuotaExceededError");
      }
      return put.call(this, value, ...args);
    };
  });
  if (phoneConfirmation) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "პროექტი", exact: true }).click();
  }
  await page.getByRole("button", { name: "საიტზე განთავსება", exact: true }).click(); await page.getByText("პროექტი საიტზე განახლდა.", { exact: true }).waitFor(); assert.equal(projectWrites, 1);
  assert.equal(refreshRequests, 1);
  const projectLink = page.getByRole("region", { name: "ჩატი" }).getByRole("link", { name: "პროექტის ნახვა საიტზე", exact: true });
  assert.equal(await projectLink.getAttribute("href"), "/ka/projects/cinema-city-review");
  if (phoneConfirmation) {
    const box = await projectLink.boundingBox();
    const composer = await page.getByLabel("შეტყობინება", { exact: true }).boundingBox();
    assert.ok(box && composer && box.y >= 0 && box.y + box.height <= composer.y, "Phone confirmation link is visible above the composer");
    await page.screenshot({ path: output + "/founder-final-phone-confirmation.png" });
  }
  await shots("published");
  if (confirmationFault === "local") confirmationFaultInjected = await page.evaluate(() => window.__confirmationWriteFailed === true);
  await page.reload(); await page.getByText("პროექტი საიტზე განახლდა.", { exact: true }).waitFor();
  assert.equal(await projectLink.getAttribute("href"), "/ka/projects/cinema-city-review");
  assert.equal(refreshRequests, 1, "Reload does not repeat publication or refresh");
  assert.equal(projectWrites, 1, "Reload does not repeat the successful transaction");
  assert.equal(await page.getByLabel("შეტყობინება", { exact: true }).isDisabled(), false, "Published chat accepts an explicit edit instruction");
  if (confirmationFault) assert.equal(confirmationFaultInjected, true);
  assert.ok(await list().getByText("განთავსდა", { exact: true }).count());
  const mirrored=[...mirrors.get(stored.draft.id).values()].sort((a,b)=>a.index-b.index);assert.ok(mirrored.some(c=>c.files.includes(driveNames[0])));
  await writeFile(output+"/founder-final-office-fixture.json",JSON.stringify({row:{id:"shared-chat",ownerUid:uid,ownerName:"QA owner",name:stored.draft.project.name,updateTime:stored.updateTime,spent:ledger.spent,reserved:ledger.reserved,closed:ledger.closed,published:ledger.published,hasTranscript:true},transcript:mirrored.map(c=>({role:c.role,text:c.text,...(c.files?{files:c.files.split("\n")}:{} )}))},null,2));
  const publishedId=stored.draft.id,publishedSlug=stored.draft.slug,publishedCalls=ledger.calls;
  replies.push(textReply('გამოქვეყნებული პროექტის რედაქტირების შეთავაზება გახსნილია.'));
  await send('ამ პროექტის შეცვლა მინდა.');await page.getByText('გამოქვეყნებული პროექტის რედაქტირების შეთავაზება გახსნილია.',{exact:true}).waitFor();
  assert.notEqual(stored.draft.id,publishedId);assert.equal(stored.draft.kind,'edit');assert.equal(stored.draft.slug,publishedSlug);
  assert.equal(sessions.get(publishedId).ledger.closed,true);assert.equal(sessions.get(publishedId).ledger.calls,publishedCalls);assert.equal(projectWrites,1);
  assert.match(JSON.stringify(counts.at(-1)),/opens the published project/);await shots('published-chat-edit',true);
  await newChat();
  const first = units.find(u => u.status === "available");
  replies.push(result([tool("start_edit", { slug: "tbilisi-acres" }, "open"), tool("set_units", { mode: "merge", units: [{ ...first, status: "sold" }] }, "sale")], "tool_use"), textReply("ბინა " + first.number + " გაყიდულად მონიშნულია შეთავაზებაში. გადაამოწმეთ ცვლილება."));
  await send("Acres-ში ბინა " + first.number + " გაყიდულია."); await page.getByText("გაყიდულად მონიშნულია შეთავაზებაში", { exact: false }).waitFor(); await shots("edit-preview", true);
  // Expired copies leave the proposal and explicit follow-up usable. Bind the
  // injected history to its ledger so preflight does not hide the expiry case.
  const expiredHistory=await page.evaluate(id => new Promise((resolve,reject) => {
    const open=indexedDB.open("adress-assistant",1);open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{const tx=open.result.transaction("conversations","readwrite"),table=tx.objectStore("conversations"),get=table.get(id);
      let history;get.onsuccess=()=>{const value=get.result;value.messages.push({role:"user",content:[{type:"document",source:{type:"file",file_id:"file_expired_qa"}}]});history=value.messages;table.put(value);};
      tx.oncomplete=()=>resolve(history);tx.onerror=()=>reject(tx.error);};
  }),stored.draft.id);
  ledger={...ledger,historyHash:historyHash(expiredHistory)};remember();
  const beforeExpiredTurns=apiTurns,beforeExpiredStages=stageRequests,beforeExpiredModel=modelCalls;
  await page.reload();
  await page.getByText("ამ საუბრის ძველი ფაილები ასისტენტს აღარ უჩანს",{exact:false}).waitFor();
  assert.equal(await page.getByLabel("შეტყობინება",{exact:true}).isDisabled(),false);
  assert.equal(await page.getByRole("button",{name:"გაგზავნა",exact:true}).isDisabled(),true);
  assert.equal(await page.getByRole("button",{name:"ფაილების დამატება",exact:true}).isDisabled(),false);
  assert.equal(await page.getByRole("button",{name:"ცვლილებების დადასტურება",exact:true}).isDisabled(),false);
  assert.equal(apiTurns,beforeExpiredTurns);assert.equal(stageRequests,beforeExpiredStages);assert.equal(modelCalls,beforeExpiredModel);
  await shots("expired-files",true);
  await shots("expired-chat");
  replies.push(textReply('ძველი ფაილის გარეშე საუბარი გრძელდება.'));
  await send('გააგრძელეთ არსებული შეთავაზებიდან.');await page.getByText('ძველი ფაილის გარეშე საუბარი გრძელდება.',{exact:true}).waitFor();
  assert.equal(modelCalls,beforeExpiredModel+1);assert.doesNotMatch(JSON.stringify(counts.at(-1)),/file_expired_qa/);
  // An open picture question can coexist with a facts/apartment confirmation.
  stored.draft.questions.push({id:'drawing-area-labels',question:'ძველი ნახაზები შევცვალოთ?',answer:null});remember();
  await page.reload();await page.getByText('ძველი ნახაზები შევცვალოთ?',{exact:true}).waitFor();
  await page.getByText(/სურათების საკითხი შეგიძლიათ მოგვიანებით/).waitFor();await shots('open-picture-question',true);
  await deleteMenu("Tbilisi Acres"); await shots("delete"); await page.getByRole("button", { name: "გაუქმება", exact: true }).click(); assert.equal(projectWrites, 1);
  await page.getByRole("button", { name: "ცვლილებების დადასტურება", exact: true }).click(); await page.getByText("პროექტი საიტზე განახლდა.", { exact: true }).waitFor(); assert.equal(projectWrites, 2); assert.deepEqual(stored.draft.project.motion, project.motion);
  assert.equal(refreshRequests, 2);
  assert.equal(await projectLink.getAttribute("href"), "/ka/projects/tbilisi-acres");
  await shots("confirmed-edit");
  const deletedId = stored.draft.id, deletedSpend = ledger.spent;
  await deleteMenu("Tbilisi Acres"); await page.getByRole("dialog", { name: "საუბრის წაშლა" }).getByRole("button", { name: "წაშლა", exact: true }).click(); await page.getByRole("heading", { name: "რით დაგეხმაროთ?" }).waitFor();
  assert.equal(projectWrites, 2); assert.equal(sessions.get(deletedId).ledger.spent, deletedSpend);
  const localDeleted = await page.evaluate(id => new Promise(resolve => { const r = indexedDB.open("adress-assistant", 1); r.onsuccess = () => { const get = r.result.transaction("conversations").objectStore("conversations").get(id); get.onsuccess = () => resolve(!get.result); }; }), deletedId); assert.equal(localDeleted, true);
  exhaustNext = true; await send("ახალი პროექტის დამატება მინდა."); await page.getByRole("button", { name: "ზღვრის გაზრდა $2-ით", exact: true }).waitFor(); await shots("ceiling");
  const beforeRaiseCalls = modelCalls; await page.getByRole("button", { name: "ზღვრის გაზრდა $2-ით", exact: true }).click(); assert.equal(ledger.ceiling, 4_000_000);
  await page.getByRole("dialog", { name: "ხარჯის ზღვრის გაზრდა" }).getByRole("button", { name: "გაუქმება", exact: true }).click();
  assert.equal(ledger.ceiling, 4_000_000); assert.equal(modelCalls, beforeRaiseCalls);
  await page.getByRole("button", { name: "ზღვრის გაზრდა $2-ით", exact: true }).click();
  await page.getByRole("dialog", { name: "ხარჯის ზღვრის გაზრდა" }).getByRole("button", { name: "ზღვრის გაზრდა", exact: true }).click(); await page.getByText("ზღვარი გაზრდილია.", { exact: false }).waitFor(); assert.equal(ledger.ceiling, 6_000_000); assert.equal(modelCalls, beforeRaiseCalls);
  await newChat(); replies.push(result([tool("set_project_facts", { name: "VIP QA", slug: "vip-qa" }, "vip")], "tool_use"), textReply("პროექტის სახელი შეთავაზებაშია.")); await send("VIP პროექტს ვამატებ."); await page.getByText("პროექტის სახელი შეთავაზებაშია.", { exact: true }).waitFor();
  await page.getByText("ბმული და წვდომა", { exact: true }).click(); await page.getByLabel("მხოლოდ VIP", { exact: true }).click();
  await page.waitForFunction(() => document.querySelector('input[aria-label="მხოლოდ VIP"]').checked);
  await page.waitForFunction(() => !document.querySelector('textarea[aria-label="შეტყობინება"]').disabled);
  const png = await sharp({ create: { width: 2, height: 2, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.5 } } }).png().toBuffer();
  await page.locator('input[type="file"]').setInputFiles({ name: "mock-photo.png", mimeType: "image/png", buffer: png }); await page.getByLabel("mock-photo.png: მოცილება").waitFor(); replies.push(textReply("სურათი წავიკითხე. ფოტოების არჩევა შეგიძლიათ მოგვწეროთ.")); await send("სურათს გიგზავნით."); await page.getByText("სურათი წავიკითხე.", { exact: false }).waitFor();
  assert.equal(uploadAccess.at(-1), "authenticated"); assert.ok(sources[0].photoUrl.includes("/authenticated/")); assert.equal(stored.draft.project.gallery.length, 0);
  await deleteMenu("VIP QA"); await page.getByRole("dialog", { name: "საუბრის წაშლა" }).getByRole("button", { name: "წაშლა", exact: true }).click(); await page.getByRole("heading", { name: "რით დაგეხმაროთ?" }).waitFor(); assert.equal(sources.length, 0);
  // The guide's restored first-upload summary must also count unreleased
  // apartments. This is browser-local work, never a saved project or board.
  const guideUnits = units.slice(0,4).map((unit,index)=>({...unit,status:["available","reserved","sold","unavailable"][index]}));
  const guideDoc=projectFromImportedBoard({...project,name:"Guide count QA"},guideUnits);
  const guideDraft={version:1,draft:{doc:guideDoc,plans:guideDoc.plans.map(plan=>({...plan,areaSqm:String(plan.areaSqm),priceFromUsd:String(plan.priceFromUsd)})),numbers:{floors:String(guideDoc.floors),pricePerSqmUsd:String(guideDoc.pricePerSqmUsd),handoverYear:String(guideDoc.handover?.year??2030),order:"0"},delivered:false},units:guideUnits,fileName:"local-status-fixture.xlsx",step:0,withoutBoard:false};
  assert.ok(parseLocalProjectDraft(guideDraft));
  await page.evaluate(({uid,draft})=>localStorage.setItem('adress-project-draft-v1:'+uid,JSON.stringify(draft)),{uid,draft:guideDraft});
  await page.goto(base+'/admin/projects/new');
  await page.getByText('მიღებულია 4 ბინა (1 თავისუფალი, 1 დაჯავშნილი, 1 გაყიდული, 1 მიუწვდომელი). შეგიძლიათ შემდეგ ნაბიჯზე გადასვლა.',{exact:true}).waitFor();
  await shots('guide-counts');assert.equal(projectWrites,2);
  assert.deepEqual(errors, []);
  if (!localInput) assert.ok(googleRequests>0&&driveListing);
  assert.ok(counts.some(request=>JSON.stringify(request).includes(driveNames[0])));
  const driveEvidence = localInput ? null : {googleRequests,name:driveListing.name,listedFiles:driveListing.files.length,brochureBytes:driveListing.files.find(f=>f.name==="Brochure. Cinema City by NEXT.pdf").size,brochureDisabled:true,selected:driveNames};
  await writeFile(output + "/founder-final-browser-result.json", JSON.stringify({ realFreeDrive:!localInput, localInput, drive:driveEvidence, phoneConfirmation, confirmationFault, confirmationFaultInjected, confirmedAfterReload:true, mockedModelAndWriters:true, screenshots, apiTurns, mockedModelCalls:modelCalls, paidCalls:0, liveWrites:0, chatAnswerAppliedSameTurn:true, answerBoxesRemoved:true, missingDeviceHistoryContinues:true, staleDevicePreservesMessageAndSpending:true, publishedChatOpensEdit:true, expiredFilesContinueAsNotes:true, expiredProposalStillConfirmed:true, openPictureQuestionConfirmed:true, mirroredBeforeReading:mirrors.size>0, stageRequests, mockedPublicationTransactions: projectWrites, workingList: true, questionsDeduplicated: true, typePicturesFromExistingUploadPath: true, parkingAndMarketSuggestion: true, staleNewConfirmationRefused: true, vipUploadProtected: true, unusedImageNotReferenced: true, deletedHistoryRemoved: true, deletedSpendingRetained: true, reloadDidNotResume: true, ceilingIncreaseRequiresConfirmation: true, guideFourStatusCounts: true, phoneOverflow: false, errors }, null, 2));
  process.stdout.write(`Final assistant UI QA passed: ${localInput ? "local CSV" : "real Drive attachment"}; confirmation fault=${confirmationFault || "none"}; mocked model/writers; chat answers/device conflict/expiry/published edit/confirmation/delete/ceiling/VIP paths; zero paid calls or live writes.\n`);
} catch (error) {
  await page.screenshot({ path: output + "/founder-final-browser-failure.png" });
  await writeFile(output + "/founder-final-browser-failure.json", JSON.stringify({ url: page.url(), text: await page.locator("body").innerText(), errors, calls, failure: error.message }, null, 2)); throw error;
} finally { await browser.close(); relay.closeAllConnections();await new Promise(resolve=>relay.close(resolve)); }
