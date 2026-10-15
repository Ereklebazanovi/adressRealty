import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { handleGoogleLink } from '../lib/assistant/google-link-route.ts';
import { createProjectDraft } from '../lib/project-draft.ts';
import { initialLedger } from '../lib/assistant/budget.ts';
import { runTurn } from '../lib/assistant/turn.ts';
import { LINK_COPY } from '../lib/assistant-links.ts';

/** Compiled panel, actual link handler/preparation/turn runner. All identity,
 * model and storage calls are local mocks; recorded public HTML is inert.
 * Explicitly reject every unmocked API/write/external request. A synthetic
 * 240-apartment workbook keeps model-path QA separate from the real 100k-row
 * HTTP/export proof. Run after check-public-links-real.mjs and next build. */
const base = process.env.ASSISTANT_QA_BASE ?? 'http://127.0.0.1:3200', relayPort = 3201;
const out = 'artifacts/qa/public-links', uid = 'qa-broker', key = 'isolated-public-link-qa-key';
await mkdir(out, { recursive: true });
const pageURL = 'https://archi.ge/en/complex/archi-universe', catalogueURL = 'https://gumbatiholding.ge/en/apartments';
const sheetId = 'qa_public_prices_123', sheetURL = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit';
const html = await readFile(out + '/developer.html', 'utf8'), catalogueHTML = await readFile(out + '/catalogue.html', 'utf8');
const publicKey = (await readFile('.env.local', 'utf8')).match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['number', 'floor', 'area m2', 'total price USD', 'layout', 'status'], ...Array.from({ length: 240 }, (_, i) => [String(i + 1).padStart(3, '0'), 1 + Math.floor(i / 20), 52.5, 120000, '1BD', 'available'])]), 'Prices');
const excel = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
let stored, ledger, sources = [], sequence = 0, mockedCalls = 0, fallbackFails = false;
const errors = [], actions = [], turns = [], screenshots = [], exports = [];
const digest = value => createHash('sha256').update(value).digest('hex');
const io = { resolve: async () => [{ address: '104.21.80.1' }], fetch: async input => {
  const u = new URL(String(input));
  if (u.hostname === 'archi.ge') return new Response(html, { headers: { 'content-type': 'text/html' } });
  if (u.hostname === 'gumbatiholding.ge') return new Response(catalogueHTML, { headers: { 'content-type': 'text/html' } });
  if (u.hostname === 'www.googleapis.com') {
    if (u.pathname.endsWith('/export')) { exports.push('api-size-refusal'); return Response.json({ error: { errors: [{ reason: 'exportSizeLimitExceeded' }] } }, { status: 403 }); }
    return Response.json({ id: sheetId, name: 'Developer prices', mimeType: 'application/vnd.google-apps.spreadsheet', modifiedTime: '2026-10-15T08:00:00Z', version: '1', capabilities: { canDownload: true } });
  }
  if (u.hostname === 'docs.google.com') { exports.push(fallbackFails ? 'public-refusal' : 'public-redirect'); return new Response(null, { status: fallbackFails ? 403 : 307, headers: { location: 'https://doc-0c-34-sheets.googleusercontent.com/export/qa' } }); }
  if (u.hostname === 'doc-0c-34-sheets.googleusercontent.com') { exports.push('public-xlsx'); return new Response(excel, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-length': String(excel.length) } }); }
  throw new Error('Unmocked source forbidden: ' + u.hostname);
} };
const relay = createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c);
    const answer = await handleGoogleLink(new Request(base + req.url, { method: req.method, headers: req.headers, body: Buffer.concat(chunks) }), { verify: async () => ({ ok: true, uid }), key, io });
    res.writeHead(answer.status, Object.fromEntries(answer.headers)); if (answer.body) Readable.fromWeb(answer.body).pipe(res); else res.end();
  } catch (e) { errors.push(e.message); res.writeHead(500); res.end(); }
});
await new Promise(r => relay.listen(relayPort, '127.0.0.1', r));
const store = {
  drafts: { getOwn: async () => structuredClone(stored), apply: async () => { throw new Error('No proposal writes expected'); } },
  ownSources: async () => sources,
  getLedger: async () => ({ value: structuredClone(ledger), updateTime: 'ledger' }),
  claim: async (_id, old, _version, nonce, reserve) => { ledger = { ...old, calls: old.calls + 1, reserved: reserve, pending: nonce, pendingAt: Date.now() }; return { value: structuredClone(ledger), updateTime: 'claimed' }; },
  putLedger: async (_id, value) => { ledger = value; return { value: structuredClone(ledger), updateTime: 'settled' }; },
};
const reply = 'ფაილები წაკითხულია. მასალა შეგიძლიათ გადაამოწმოთ.';
const model = { count: async () => 10000, final: async request => {
  mockedCalls++; assert.ok(JSON.stringify(request.system).includes(LINK_COPY.video));
  const video = JSON.stringify(request.messages.at(-1)).includes('youtu.be');
  if (!video) {
    const workbook = sources.find(s => s.name.includes('Developer prices.xlsx') || s.name.includes('Manual prices.xlsx'));
    assert.ok(workbook); assert.equal(JSON.parse(workbook.text).sheets[0].rows.length, 241);
    if (mockedCalls === 1) assert.ok(sources.some(s => s.text.includes('University Street')));
  }
  return { id: 'qa-message-' + mockedCalls, role: 'assistant', type: 'message', model: 'claude-opus-5-5', content: [{ type: 'text', text: video ? LINK_COPY.video : reply }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 100, output_tokens: 30, cache_creation_input_tokens: 10000, cache_read_input_tokens: 0, cache_creation: { ephemeral_1h_input_tokens: 10000, ephemeral_5m_input_tokens: 0 } } };
} };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
await context.route('**/*', async route => {
  const req = route.request(), u = new URL(req.url()), json = body => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  if (u.origin === base && u.pathname === '/__qa_auth_seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
  if (u.origin === base && u.pathname === '/api/admin/assistant/links') return route.fulfill({ response: await context.request.fetch('http://127.0.0.1:' + relayPort + u.pathname, { method: 'POST', headers: req.headers(), data: req.postDataBuffer() }) });
  if (u.origin === base && u.pathname === '/api/admin/assistant') {
    const b = req.method() === 'POST' ? req.postDataJSON() : null;
    if (!b) return json(u.searchParams.has('id') ? { stored, ledger, sources } : { conversations: [], defaultCeiling: 4 });
    actions.push(b.action);
    if (b.action === 'cleanup') return json({ removed: [], failed: [] });
    if (b.action === 'share') return json({ shared: true });
    if (b.action === 'create') { const id = 'qa-public-links-' + ++sequence; stored = { draft: createProjectDraft({ id, ownerUid: uid, slug: 'conversation-' + id, now: new Date().toISOString() }), updateTime: 'fixture-' + sequence }; ledger = initialLedger(); sources = []; return json({ stored, ledger, officeShared: true }); }
    if (b.action === 'stage') { const { data, ...metadata } = b.source; const source = { ...metadata, id: digest(metadata.id), partId: metadata.id, fileId: null, text: data, hash: digest(data), createdAt: Date.now() }; sources.push(source); return json({ source }); }
    if (b.action === 'turn') { const { action, ...payload } = b; void action; turns.push(payload); const events = []; await runTurn(payload, store, model, e => events.push(e), AbortSignal.timeout(30000)); return route.fulfill({ contentType: 'application/x-ndjson', body: events.map(e => JSON.stringify(e) + '\n').join('') }); }
    throw new Error('Live action forbidden: ' + b.action);
  }
  if (u.origin === base && u.pathname.startsWith('/api/')) throw new Error('Unmocked API forbidden: ' + u.pathname);
  if (u.origin === base) return route.continue();
  if (u.hostname === 'identitytoolkit.googleapis.com') return json({ users: [{ localId: uid, email: 'qa@example.test', emailVerified: true, providerUserInfo: [{ providerId: 'password', rawId: 'qa@example.test', email: 'qa@example.test' }] }] });
  if (u.hostname === 'firestore.googleapis.com') { assert.ok(!u.pathname.endsWith(':commit')); return json({ fields: {} }); }
  throw new Error('External request forbidden: ' + u.hostname);
});
const page = await context.newPage(); page.setDefaultTimeout(30000); page.on('pageerror', e => errors.push(e.message));
async function shot(name) {
  for (const width of [1440, 390]) { await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 }); await page.screenshot({ path: out + '/browser-' + name + '-' + width + '.png' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); screenshots.push('browser-' + name + '-' + width + '.png'); }
  await page.setViewportSize({ width: 1440, height: 1000 });
}
async function paste(text) { const box = page.getByLabel('შეტყობინება', { exact: true }); await box.fill(text); await box.evaluate((el, text) => { const data = new DataTransfer(); data.setData('text/plain', text); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true })); }, text); }
async function fresh() { await page.locator('nav[aria-label="საუბრები"]').getByRole('button', { name: 'ახალი საუბარი', exact: true }).first().click(); }
async function manualAndSend() {
  await page.locator('input[type=file]').setInputFiles({ name: 'Manual prices.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: excel });
  await page.getByLabel('Manual prices.xlsx: მოცილება', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click(); await page.getByText(reply, { exact: false }).waitFor();
}
try {
  await page.goto(base + '/__qa_auth_seed');
  await page.evaluate(async ({ publicKey, uid }) => {
    const jwt = btoa(JSON.stringify({ alg: 'none' })) + '.' + btoa(JSON.stringify({ sub: uid, user_id: uid, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })) + '.mock';
    await new Promise((resolve, reject) => { const r = indexedDB.open('firebaseLocalStorageDb', 1); r.onupgradeneeded = () => r.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); r.onsuccess = () => { const db = r.result, tx = db.transaction('firebaseLocalStorage', 'readwrite'); tx.objectStore('firebaseLocalStorage').put({ fbase_key: 'firebase:authUser:' + publicKey + ':address-realty', value: { uid, email: 'qa@example.test', emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'password', uid: 'qa@example.test', email: 'qa@example.test' }], stsTokenManager: { refreshToken: 'mock', accessToken: jwt, expirationTime: Date.now() + 3600000 }, createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey: publicKey, appName: 'address-realty' } }); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = reject; }; r.onerror = reject; });
  }, { publicKey, uid });
  await page.goto(base + '/admin/assistant'); await page.getByRole('heading', { name: 'რით დაგეხმაროთ?' }).waitFor();
  await paste('წაიკითხე პროექტის აღწერა და ფასები: ' + pageURL + '\n' + sheetURL);
  const panel = page.locator('[data-link-picker]'); await panel.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).waitFor();
  assert.equal(await panel.locator('input:checked').count(), 2); await shot('picker');
  await panel.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).click(); await panel.waitFor({ state: 'detached' });
  await page.getByLabel('Developer prices.xlsx: მოცილება', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click(); await page.getByText(reply, { exact: false }).waitFor();
  assert.ok(!turns[0].text.includes('https://')); await shot('read');
  await page.getByLabel('შეტყობინება', { exact: true }).fill('ვიდეო დაამატე: https://youtu.be/qa');
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click(); await page.getByText(LINK_COPY.video, { exact: true }).waitFor(); await shot('video');
  await fresh(); await paste('ამ პროექტის ბინები წაიკითხე: ' + catalogueURL);
  await page.getByText(LINK_COPY.catalogue, { exact: true }).waitFor(); await shot('catalogue-refusal');
  await panel.getByRole('button', { name: 'დახურვა', exact: true }).click(); await manualAndSend(); assert.ok(!turns.at(-1).text.includes(catalogueURL));
  await fresh(); fallbackFails = true; await paste('ფასები წაიკითხე: ' + sheetURL);
  await panel.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).click();
  await page.getByText(LINK_COPY.exportLarge, { exact: true }).waitFor(); await shot('export-refusal');
  await panel.getByRole('button', { name: 'დახურვა', exact: true }).click(); await manualAndSend(); await shot('recovered');
  assert.equal(mockedCalls, 4); assert.equal(errors.length, 0); assert.ok(exports.includes('public-xlsx') && exports.includes('public-refusal'));
  const report = { at: new Date().toISOString(), base, pastedGenericPage: true, automaticSheetFallback: true, workbookRows: 240, catalogueRefusal: true, sendAfterCatalogueRefusal: true, fallbackRefusal: true, sendAfterFallbackRefusal: true, videoLine: LINK_COPY.video, mockedModelCalls: mockedCalls, paidCalls: 0, liveWrites: 0, exports, screenshots, errors };
  await writeFile(out + '/browser-proof.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
} catch (e) { await page.screenshot({ path: out + '/browser-failure.png' }); console.error(e); console.error((await page.locator('body').innerText()).slice(-2200)); process.exitCode = 1; }
finally { await browser.close(); relay.closeAllConnections(); await new Promise(r => relay.close(r)); }
