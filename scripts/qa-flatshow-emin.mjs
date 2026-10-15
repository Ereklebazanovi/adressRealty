import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import * as XLSX from 'xlsx';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
import { createProjectDraft, draftSummary } from '../lib/project-draft.ts';
import { dispatchDraftTool } from '../lib/project-draft-tools.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
import { runTurn } from '../lib/assistant/turn.ts';

/** Emin's exact office text, compiled UI and production adapter/turn/dispatch.
 * Publisher responses are recorded public fixtures. Identity, model, uploads
 * and every writer are strict local mocks; live Firestore/model calls cannot run.
 * Run against next start --hostname 127.0.0.1 --port 3100. */
const base = process.env.ASSISTANT_QA_BASE ?? 'http://127.0.0.1:3100', out = 'artifacts/qa', uid = 'qa-broker', key = 'isolated-flatshow-ticket-key';
await mkdir(out, { recursive: true });
const conversation = JSON.parse(await readFile(out + '/flatshow-emin-conversation.json', 'utf8'));
const exact = conversation.messages.document.documents.find(d => d.fields.role.stringValue === 'user');
const message = exact.fields.text.stringValue, names = exact.fields.files.stringValue.split('\n');
const hits = JSON.parse(await readFile('artifacts/downtown/oriental-hits.json', 'utf8'));
let publisher = JSON.parse(hits.find(hit => hit.u.includes('get-filter-data')).body);
const html = await readFile(out + '/flatshow-oriental.html', 'utf8');
const publicKey = (await readFile('.env.local', 'utf8')).match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const jpeg = await sharp({ create: { width: 640, height: 480, channels: 3, background: '#f7f4ef' } }).jpeg().toBuffer();
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Project', 'Payment terms', 'White box', 'Turnkey'], ['Oriental (Tbilisi, Ortachala)', '20% down, 40% installments, 40% December 2028', 'December 2028', 'June 2029']]), 'Finance');
const excel = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
let stored, ledger, sources = [], snapshot, phase = 'new', callsInPhase = 0, version = 0, upload = 0, mockedCalls = 0, changedNumber;
const errors = [], screenshots = [], actions = [], toolCalls = [], listings = [], turns = [];
const stamp = () => new Date(Date.now() + ++version).toISOString();
const digest = text => createHash('sha256').update(text).digest('hex');
const io = { resolve: async () => [{ address: '104.21.80.1' }], fetch: async input => {
  const u = new URL(String(input));
  if (u.hostname === 'pro-api.flat.show') return Response.json({ 'hydra:member': [{ id: 'fs_fixture_uid' }], 'hydra:totalItems': 1 });
  if (u.hostname === 'dev1.flat.show') return Response.json(publisher);
  if (u.hostname === 'next-property.com') return new Response(html, { headers: { 'content-type': 'text/html' } });
  throw new Error('Unexpected publisher request ' + u.hostname);
} };
const relay = createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c);
    const answer = await handleGoogleLink(new Request(base + req.url, { method: req.method, headers: req.headers, body: Buffer.concat(chunks) }), { verify: async () => ({ ok: true, uid }), key, io });
    if (answer.ok && JSON.parse(Buffer.concat(chunks)).action === 'list') listings.push(await answer.clone().json());
    res.writeHead(answer.status, Object.fromEntries(answer.headers)); if (answer.body) Readable.fromWeb(answer.body).pipe(res); else res.end();
  } catch (e) { errors.push(e.message); res.writeHead(500); res.end(); }
}); await new Promise(resolve => relay.listen(3101, '127.0.0.1', resolve));
function tableRows() {
  const source = [...sources].reverse().find(s => s.name.includes('apartments.csv'));
  assert.ok(source); return JSON.parse(source.text).sheets[0].rows.slice(1).map(r => r.cells);
}
const asUnit = row => ({ block: '', number: row[0], floor: Number(row[1]), areaSqm: Number(row[2]), priceUsd: Number(row[5]) || null, plan: row[7], status: row[9], views: [] });
const tool = (name, input) => ({ type: 'tool_use', id: 'qa_' + toolCalls.length + '_' + name, name, input });
const result = (content, stop_reason) => ({ id: 'msg_fixture', role: 'assistant', type: 'message', model: 'claude-opus-5-5', content, stop_reason, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 200, cache_creation_input_tokens: 10000, cache_read_input_tokens: 0, cache_creation: { ephemeral_1h_input_tokens: 10000, ephemeral_5m_input_tokens: 0 } } });
const store = {
  drafts: { getOwn: async () => structuredClone(stored), apply: async (_id, expected, calls) => {
    assert.equal(expected, stored.updateTime); toolCalls.push(...calls);
    const applied = await dispatchDraftTool(stored.draft, calls[0], { getProject: async () => snapshot, listProjects: async () => [snapshot] });
    if (!applied.result.ok) console.error('Fixture tool refusal:', calls[0].name, JSON.stringify(applied.result));
    assert.equal(applied.result.ok, true, JSON.stringify(applied.result)); stored = { draft: applied.draft, updateTime: stamp() }; return { ...stored, results: [applied.result] };
  } }, ownSources: async () => sources,
  getLedger: async () => ({ value: structuredClone(ledger), updateTime: 'ledger' }),
  claim: async (_id, old, _version, nonce, reserve) => { ledger = { ...old, calls: old.calls + 1, reserved: reserve, pending: nonce, pendingAt: Date.now() }; return { value: structuredClone(ledger), updateTime: 'claimed' }; },
  putLedger: async (_id, value) => { ledger = value; return { value: structuredClone(ledger), updateTime: 'settled' }; },
};
const model = { count: async () => 10000, final: async request => {
  mockedCalls++; callsInPhase++;
  assert.ok(JSON.stringify(request.system).includes('at most three short questions'));
  if (phase === 'edit' && callsInPhase === 1) return result([tool('start_edit', { slug: 'next-oriental' })], 'tool_use');
  if (callsInPhase === (phase === 'new' ? 1 : 2)) {
    const rows = tableRows(); assert.equal(rows.length, 192);
    assert.ok(rows.some(r => r[9] === 'unavailable')); assert.ok(!rows.some(r => /^P\d/i.test(r[0])));
    assert.ok(sources.some(s => s.name.endsWith('description.txt') && s.text.includes('Mtkvari')) || phase === 'edit');
    if (phase === 'edit') return result([tool('set_units', { mode: 'merge', units: [asUnit(rows.find(r => r[0] === changedNumber))] })], 'tool_use');
    const available = rows.filter(row => row[9] === 'available').map(asUnit); assert.equal(available.length, 35);
    assert.ok(request.messages.at(-1).content.at(-1).text.includes('დაამატე მხოლოდ მწვანე ფერის'));
    assert.ok(sources.some(s => s.name.includes('source and parking') && s.text.includes('spaces (all statuses): 60')));
    const photo = sources.find(s => s.photoUrl)?.photoUrl; assert.ok(photo);
    return result([tool('set_project_facts', { slug: 'next-oriental', name: 'NEXT Oriental', developer: 'NEXT', parking: { spaces: 60, areaSqm: 13.75, priceUsd: 20000 } }),
      tool('set_units', { mode: 'replace', units: available, sourceFiles: sources.map(s => s.name) }),
      tool('add_photos', { photos: [], main: photo })], 'tool_use');
  }
  return result([{ type: 'text', text: phase === 'new' ? 'წინადადებაში 35 თავისუფალი ბინაა. პარკინგი ცალკეა: სულ 60 ადგილი, თითო 13.75 მ² და $20,000. ვიდეო ცალკე ემატება.\nგანვადების შეუსაბამო არითმეტიკული ციფრები ტექსტში არ გამიმეორებია.' : 'შეცვლილია ერთი ბინის სტატუსი. დანარჩენი ბინები შენარჩუნებულია. წინადადება შეგიძლიათ გადაამოწმოთ.' }], 'end_turn');
} };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
await context.route('**/*', async route => {
  const req = route.request(), u = new URL(req.url()), json = body => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  if (u.origin === base && u.pathname === '/__qa_auth_seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
  if (u.origin === base && u.pathname === '/api/admin/assistant/links') return route.fulfill({ response: await context.request.fetch('http://127.0.0.1:3101' + u.pathname, { method: 'POST', headers: req.headers(), data: req.postDataBuffer() }) });
  if (u.origin === base && u.pathname === '/api/cloudinary/sign') return json({ ok: true, ticket: { cloudName: 'test', apiKey: 'mock', timestamp: 123, signature: 'mock', folder: 'mock', deliveryType: 'upload' } });
  if (u.origin === base && u.pathname === '/api/admin/assistant') {
    const body = req.method() === 'POST' ? req.postDataJSON() : null;
    if (!body) return json(u.searchParams.has('id') ? { stored, ledger, sources } : { conversations: [], defaultCeiling: 4 });
    actions.push(body.action);
    if (body.action === 'cleanup') return json({ removed: [], failed: [] });
    if (body.action === 'share') return json({ shared: true });
    if (body.action === 'create') { stored = { draft: createProjectDraft({ id: 'qa-flatshow-' + phase, ownerUid: uid, slug: 'conversation-qa-flatshow-' + phase, now: stamp() }), updateTime: stamp() }; ledger = initialLedger(); sources = []; return json({ stored, ledger, officeShared: true }); }
    if (body.action === 'stage') { const { data, ...metadata } = body.source; const source = { ...metadata, id: digest(metadata.id), partId: metadata.id, fileId: metadata.kind === 'text' ? null : 'file_fixture_' + sources.length, text: metadata.kind === 'text' ? data : undefined, hash: digest(data), createdAt: Date.now() }; sources.push(source); return json({ source }); }
    if (body.action === 'turn') { const { action, ...payload } = body; void action; turns.push(payload); const events = []; await runTurn(payload, store, model, e => events.push(e), AbortSignal.timeout(30000)); return route.fulfill({ contentType: 'application/x-ndjson', body: events.map(e => JSON.stringify(e) + '\n').join('') }); }
    throw new Error('Unexpected write action ' + body.action);
  }
  if (u.origin === base && u.pathname.startsWith('/api/')) throw new Error('Unmocked API forbidden: ' + u.pathname);
  if (u.origin === base) return route.continue();
  if (u.hostname === 'identitytoolkit.googleapis.com') return json({ users: [{ localId: uid, email: 'qa@example.test', emailVerified: true, providerUserInfo: [{ providerId: 'password', rawId: 'qa@example.test', email: 'qa@example.test' }] }] });
  if (u.hostname === 'firestore.googleapis.com') { assert.ok(!u.pathname.endsWith(':commit'), 'Live writes are forbidden'); return json({ fields: {} }); }
  if (u.hostname === 'api.cloudinary.com') return json({ secure_url: 'https://res.cloudinary.com/test/image/upload/v1/mock-' + ++upload + '.jpg', width: 640, height: 480 });
  if (u.hostname === 'res.cloudinary.com') return route.fulfill({ contentType: 'image/jpeg', body: jpeg });
  throw new Error('External network forbidden: ' + u.hostname);
});
const page = await context.newPage(); page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message));
async function shot(name) {
  for (const width of [1440, 390]) { await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 }); await page.screenshot({ path: out + '/flatshow-emin-' + name + '-' + width + '.png' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); screenshots.push('flatshow-emin-' + name + '-' + width + '.png'); }
  await page.setViewportSize({ width: 1440, height: 1000 });
}
async function paste(text) {
  const box = page.getByLabel('შეტყობინება', { exact: true }); await box.fill(text);
  await box.evaluate((el, text) => { const data = new DataTransfer(); data.setData('text/plain', text); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true })); }, text);
  await page.locator('[data-link-picker]').getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).waitFor();
}
try {
  await page.goto(base + '/__qa_auth_seed');
  await page.evaluate(async ({ publicKey, uid }) => {
    const jwt = btoa(JSON.stringify({ alg: 'none' })) + '.' + btoa(JSON.stringify({ sub: uid, user_id: uid, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })) + '.mock';
    await new Promise((resolve, reject) => { const r = indexedDB.open('firebaseLocalStorageDb', 1); r.onupgradeneeded = () => r.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); r.onsuccess = () => { const db = r.result, tx = db.transaction('firebaseLocalStorage', 'readwrite'); tx.objectStore('firebaseLocalStorage').put({ fbase_key: 'firebase:authUser:' + publicKey + ':address-realty', value: { uid, email: 'qa@example.test', emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'password', uid: 'qa@example.test', email: 'qa@example.test' }], stsTokenManager: { refreshToken: 'mock', accessToken: jwt, expirationTime: Date.now() + 3600000 }, createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey: publicKey, appName: 'address-realty' } }); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = reject; }; r.onerror = reject; });
  }, { publicKey, uid });
  await page.goto(base + '/admin/assistant'); await page.getByRole('heading', { name: 'რით დაგეხმაროთ?' }).waitFor();
  await paste(message); assert.equal(await page.locator('[data-link-picker] input:checked').count(), 3); await shot('picker');
  await page.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).click(); await page.locator('[data-link-picker]').waitFor({ state: 'detached' });
  await page.locator('input[type=file]').setInputFiles(names.map(name => ({ name, mimeType: name.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'image/jpeg', buffer: name.endsWith('.xlsx') ? excel : jpeg })));
  await page.getByLabel(names.at(-1) + ': მოცილება', { exact: true }).waitFor(); await shot('attachments');
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click(); await page.getByText('წინადადებაში 35 თავისუფალი ბინაა.', { exact: false }).waitFor();
  assert.equal(stored.draft.units.length, 35); assert.ok(stored.draft.units.every(unit => unit.status === 'available')); assert.deepEqual(stored.draft.project.parking, { spaces: 60, areaSqm: 13.75, priceUsd: 20000 });
  assert.equal(stored.draft.drawingConfirmations.length, 0); assert.equal(stored.draft.questions.length, 0); assert.ok(!turns[0].text.includes('flatshow.property') && !turns[0].text.includes('https://next-property.com'));
  await shot('proposal');
  const initial = structuredClone(stored.draft.units), project = structuredClone(stored.draft.project); snapshot = { project, units: initial, fileName: 'existing.csv', projectUpdateTime: stamp(), boardUpdateTime: stamp() };
  changedNumber = initial[0].number;
  for (const category of Object.values(publisher)) for (const unit of Object.values(category.filter_all_data)) if (unit['placement.numeration'] === changedNumber) unit['placement_status.module_name'] = 'RESERVED';
  phase = 'edit'; callsInPhase = 0;
  await page.locator('nav[aria-label="საუბრები"]').getByRole('button', { name: 'ახალი საუბარი', exact: true }).first().click();
  await paste('NEXT Oriental-ის სტატუსები განაახლე: https://flatshow.property/Tbilisi_Oriental#/');
  assert.equal(await page.locator('[data-link-picker] input:checked').count(), 2);
  await page.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).click(); await page.locator('[data-link-picker]').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click(); await page.getByText('შეცვლილია ერთი ბინის სტატუსი.', { exact: false }).waitFor();
  assert.equal(stored.draft.kind, 'edit'); assert.equal(stored.draft.units.length, 35); assert.equal(stored.draft.units.find(unit => unit.number === changedNumber).status, 'reserved');
  assert.deepEqual(stored.draft.units.filter(unit => unit.number !== changedNumber), initial.filter(unit => unit.number !== changedNumber));
  assert.equal(toolCalls.filter(call => call.name === 'set_units').at(-1).input.units.length, 1); await shot('status-refresh'); assert.equal(errors.length, 0);
  const report = { exactMessage: true, attachmentNames: names, ordinarySources: 11, apartmentSourceRows: 192, proposedAvailable: 35, parking: { total: 60, areaSqm: 13.75, priceUsd: 20000 }, optionalDrawings: listings[0].files.filter(file => file.folder).length, drawingsConfirmed: 0, sameLinkRefresh: { changedNumber, rowsChanged: 1, preserved: 34, summary: draftSummary(stored.draft).counts }, mockedModelCalls: mockedCalls, paidCalls: 0, liveWrites: 0, screenshots, errors };
  await writeFile(out + '/flatshow-emin-browser.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
} catch (error) { await page.screenshot({ path: out + '/flatshow-emin-failure.png' }); console.error(error); console.error((await page.locator('body').innerText()).slice(-1800)); process.exitCode = 1; }
finally { await browser.close(); relay.closeAllConnections(); await new Promise(resolve => relay.close(resolve)); }
