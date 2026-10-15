import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import * as XLSX from 'xlsx';
import { handleGoogleLink } from '../../lib/assistant/google-link-route.ts';
import { LINK_COPY } from '../../lib/assistant-links.ts';
import { createProjectDraft } from '../../lib/project-draft.ts';
import { initialLedger } from '../../lib/assistant/budget.ts';

/** Emin's 2026-10-15 path on the compiled screen: a Drive folder whose Google
 * Sheet Google refuses to export, a photo that downloads, the same price list
 * attached by hand, then send. Identity, Google and every model/write route
 * are mocks; nothing paid, nothing live. Run against `next start -p 3100`. */
const base = 'http://127.0.0.1:3100', out = 'artifacts/qa', uid = 'qa-broker', key = 'mock-drive-key';
const env = await readFile('.env.local', 'utf8'), publicKey = env.match(/^NEXT_PUBLIC_FIREBASE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)[1];
const folder = 'oriental_folder_123', sheet = 'prices_sheet_12345', photo = 'photo_public_12345', stamp = '2026-10-15T08:00:00.000Z';
const jpeg = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#c15e36' } }).jpeg().toBuffer();
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['ბინა', 'სართული', 'ფართი', 'ფასი', 'სტატუსი'], ['A101', 1, 45.2, 120000, 'თავისუფალი']]), 'Prices');
const xlsx = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
const meta = f => ({ modifiedTime: stamp, version: '1', capabilities: { canDownload: true }, ...f });
const files = { [sheet]: meta({ id: sheet, name: 'Prices - NEXT', mimeType: 'application/vnd.google-apps.spreadsheet' }), [photo]: meta({ id: photo, name: 'Copy of 5.jpg', mimeType: 'image/jpeg', size: String(jpeg.length) }), video_public_123: meta({ id: 'video_public_123', name: 'Oriental video', mimeType: 'video/mp4', size: '196000000' }) };
const calls = []; const errors = [];
const io = { resolve: async () => [{ address: '142.250.1.1' }], fetch: async (input) => {
  const u = new URL(String(input));
  if (u.pathname.endsWith('/export')) return Response.json({ error: { code: 403, errors: [{ reason: 'exportSizeLimitExceeded' }], message: 'This file is too large to be exported.' } }, { status: 403 });
  if (u.searchParams.get('alt') === 'media') return new Response(jpeg, { headers: { 'content-type': 'image/jpeg', 'content-length': String(jpeg.length) } });
  if (u.pathname.endsWith('/files')) return Response.json({ files: Object.values(files) });
  const id = u.pathname.split('/').pop();
  return Response.json(id === folder ? meta({ id: folder, name: 'Oriental', mimeType: 'application/vnd.google-apps.folder' }) : files[id]);
} };
const server = createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = new Request('http://127.0.0.1:3100' + req.url, { method: req.method, headers: { ...req.headers, origin: 'http://127.0.0.1:3100' }, body: Buffer.concat(chunks) });
  const answer = await handleGoogleLink(r, { verify: async () => ({ ok: true, uid }), key, io });
  res.writeHead(answer.status, Object.fromEntries(answer.headers)); if (answer.body) Readable.fromWeb(answer.body).pipe(res); else res.end();
}); await new Promise(resolve => server.listen(3101, '127.0.0.1', resolve));

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
let stored, ledger, turn = null;
await context.route('**/*', async route => {
  const req = route.request(), u = new URL(req.url()); const json = v => route.fulfill({ contentType: 'application/json', body: JSON.stringify(v) });
  if (u.origin === base && u.pathname === '/__qa_auth_seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' });
  if (u.origin === base && u.pathname === '/api/cloudinary/sign') return json({ ok: true, ticket: { cloudName: 'test', apiKey: 'mock', timestamp: 123, signature: 'mock', folder: 'mock', deliveryType: 'upload' } });
  if (u.origin === base && u.pathname === '/api/admin/assistant/links') return route.continue({ url: 'http://127.0.0.1:3101' + u.pathname });
  if (u.origin === base && u.pathname === '/api/admin/assistant') {
    const b = req.method() === 'POST' ? req.postDataJSON() : null;
    if (!b) return json(u.searchParams.get('id') ? { stored, ledger } : { conversations: [], defaultCeiling: 4 });
    calls.push(b.action);
    if (b.action === 'cleanup') return json({ removed: [], failed: [] });
    if (b.action === 'create') { const draft = createProjectDraft({ id: 'qa-emin', ownerUid: uid, slug: 'conversation-qa-emin', now: stamp }); stored = { draft, updateTime: 'fixture-1' }; ledger = initialLedger(); return json({ stored, ledger, officeShared: true }); }
    if (b.action === 'share') return json({ shared: true });
    if (b.action === 'stage') { const { data, ...m } = b.source; return json({ source: { ...m, id: createHash('sha256').update(m.id).digest('hex'), partId: m.id, fileId: m.kind === 'text' ? null : 'file_fixture', text: m.kind === 'text' ? data : undefined, hash: createHash('sha256').update(data).digest('hex'), createdAt: Date.now() } }); }
    if (b.action === 'turn') { turn = b; return route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ type: 'error', message: 'QA: შეჩერდა მოდელამდე.' }) + '\n' }); }
    return json({});
  }
  if (u.origin === base) return route.continue();
  if (u.hostname === 'identitytoolkit.googleapis.com') return json({ users: [{ localId: uid, email: 'qa@example.test', emailVerified: true, providerUserInfo: [{ providerId: 'password', rawId: 'qa@example.test', email: 'qa@example.test' }] }] });
  if (u.hostname === 'firestore.googleapis.com') return json({ fields: {} });
  if (u.hostname === 'api.cloudinary.com') return json({ secure_url: 'https://res.cloudinary.com/test/image/upload/v1/mock.jpg', width: 64, height: 48 });
  if (u.hostname === 'res.cloudinary.com') return route.fulfill({ contentType: 'image/jpeg', body: jpeg });
  throw new Error('Unexpected external host ' + u.hostname);
});
const page = await context.newPage(); page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message));
const shot = name => page.screenshot({ path: `${out}/emin-oriental-${name}.png` });
try {
  await page.goto(base + '/__qa_auth_seed');
  await page.evaluate(async publicKey => {
    const uid = 'qa-broker', jwt = btoa(JSON.stringify({ alg: 'none' })) + '.' + btoa(JSON.stringify({ sub: uid, user_id: uid, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })) + '.mock';
    await new Promise((resolve, reject) => { const r = indexedDB.open('firebaseLocalStorageDb', 1); r.onupgradeneeded = () => r.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); r.onsuccess = () => { const tx = r.result.transaction('firebaseLocalStorage', 'readwrite'); tx.objectStore('firebaseLocalStorage').put({ fbase_key: 'firebase:authUser:' + publicKey + ':address-realty', value: { uid, email: 'qa@example.test', emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'password', uid: 'qa@example.test', email: 'qa@example.test' }], stsTokenManager: { refreshToken: 'mock', accessToken: jwt, expirationTime: Date.now() + 3600000 }, createdAt: String(Date.now()), lastLoginAt: String(Date.now()), apiKey: publicKey, appName: '[DEFAULT]' } }); tx.oncomplete = resolve; tx.onerror = reject; }; r.onerror = reject; });
  }, publicKey);
  await page.goto(base + '/admin/assistant'); await page.getByRole('heading', { name: 'რით დაგეხმაროთ?' }).waitFor();
  const link = 'https://drive.google.com/drive/folders/' + folder, box = page.getByLabel('შეტყობინება', { exact: true });
  // As a real paste: the URL lands in the message and the picker opens.
  await box.fill('ახალი პროექტი: Tbilisi Oriental, NEXT. ' + link);
  await box.evaluate((el, url) => { el.focus(); const d = new DataTransfer(); d.setData('text/plain', url); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })); }, link);
  const panel = page.locator('[data-link-picker]'); await panel.getByRole('heading', { name: 'Oriental', exact: true }).waitFor();
  await panel.getByRole('button', { name: 'არჩეული ფაილების დამატება', exact: true }).click();
  await page.getByText(LINK_COPY.exportLarge, { exact: true }).waitFor();
  await page.getByLabel('Copy of 5.jpg: მოცილება', { exact: true }).waitFor();
  const summary = await panel.locator('[data-link-refusal]').innerText(); await shot('after-download');
  // The office attaches the Excel it downloaded by hand, then sends.
  await page.locator('input[type=file]').setInputFiles({ name: 'Prices - NEXT.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx });
  await page.getByLabel('Prices - NEXT.xlsx: მოცილება', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'გაგზავნა', exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes('QA: შეჩერდა მოდელამდე.') || document.body.innerText.includes('წაკითხვა შეწყდა'), null, { timeout: 30000 }).catch(() => {});
  await shot('after-send');
  assert.ok(turn, 'send never reached the reading step (the frozen-send defect)');
  assert.ok(!turn.text.includes('drive.google.com'), 'the URL leaked into the model text');
  const result = { picker: 'opened', sheetRefusal: LINK_COPY.exportLarge, photoAttached: true, manualExcelAttached: true, summary, sendReachedTurn: true, turnText: turn.text, sourcesSent: turn.sourceIds?.length ?? null, actions: calls, paidCalls: 0, liveWrites: 0, errors };
  await writeFile(`${out}/emin-oriental-result.json`, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result, null, 1));
} catch (e) { await shot('failure'); console.log('FAILED', e.message, 'actions', calls, 'errors', errors); console.log((await page.locator('body').innerText()).slice(0, 1500)); process.exitCode = 1; }
finally { await browser.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); }
