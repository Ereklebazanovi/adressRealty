import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { lookup } from 'node:dns/promises';
import * as XLSX from 'xlsx';
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile } from '../lib/assistant/google-links.ts';
import { prepareDroppedFile } from '../lib/assistant-client.ts';

/** Free public catalogue reads through the real owner-signed input adapter.
 * Record public contracts for offline tests/QA. No model, account, upload,
 * office data, publisher key, cookie or contact-form call is involved. */
const out = 'artifacts/qa/alliance-okto', uid = 'free-catalogue-proof', key = 'isolated-catalogue-proof-key';
await mkdir(out, { recursive: true });
const urls = ['https://alliance.ge/ge/projects/alliance-highline/apartments', 'https://oktogroup.ge/en/project/17/plan'];
const recorded = new Map(), requests = [];
const io = { resolve: host => lookup(host, { all: true }), fetch: async (input, init) => {
  const u = new URL(String(input)); assert.ok(['alliance.ge', 'oktogroup.ge'].includes(u.hostname));
  const headers = new Headers(init?.headers); assert.equal(init?.credentials, 'omit');
  for (const name of ['authorization', 'cookie', 'x-xsrf-token', 'x-goog-api-key']) assert.equal(headers.has(name), false);
  const response = await fetch(input, init), text = await response.clone().text();
  const id = u.href + '\n' + (init?.body ?? '');
  if (!recorded.has(id)) recorded.set(id, { url: u.href, method: init?.method ?? 'GET', body: init?.body ?? null, status: response.status, type: response.headers.get('content-type'), text });
  requests.push({ host: u.hostname, path: u.pathname, query: u.search, body: init?.body ?? null, status: response.status, bytes: Buffer.byteLength(text) });
  return response;
} };
const results = [];
try {
  for (const url of urls) {
    const started = Date.now(), listing = await listAttachmentLinks([url], uid, key, AbortSignal.timeout(180000), io);
    const files = listing.files.filter(f => f.selected); assert.equal(files.length, 2);
    const selection = selectGoogleFiles(files.map(f => f.ticket), uid, key), csv = files.find(f => f.name.endsWith('.csv'));
    const response = await downloadGoogleFile(selection.ticket, csv.id, uid, key, AbortSignal.timeout(180000), io);
    const text = await response.text(), file = new File([text], csv.name, { type:'text/csv' });
    const parts = await prepareDroppedFile(file, () => {}); assert.ok(parts.every(p => p.part.kind === 'text'));
    const wb = XLSX.read(text, { type:'string', raw:true }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1 });
    const counts = { available:0, reserved:0, sold:0, unavailable:0 };
    for (const row of rows.slice(1)) { assert.ok(Object.hasOwn(counts, row[8])); counts[row[8]]++; }
    const name = url.includes('alliance') ? 'alliance' : 'okto'; await writeFile(out + '/' + name + '-apartments.csv', text);
    results.push({ url, name:listing.name, files:files.map(f => ({ name:f.name, bytes:f.size })), apartments:rows.length-1, counts, examples:[rows[0], ...rows.slice(1,4), ...rows.slice(-2)], preparedParts:parts.length, elapsedMs:Date.now()-started });
  }
} finally { await writeFile(out + '/recorded-responses.json', JSON.stringify([...recorded.values()])); }
const report = { at:new Date().toISOString(), results, requests, paidCalls:0, liveWrites:0, uploads:0 };
await writeFile(out + '/real-proof.json', JSON.stringify(report,null,2)); console.log(JSON.stringify(report,null,2));
