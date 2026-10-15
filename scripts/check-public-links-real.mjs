import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { lookup } from 'node:dns/promises';
import * as XLSX from 'xlsx';
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile } from '../lib/assistant/google-links.ts';
import { LINK_COPY, WORKBOOK_BYTES } from '../lib/assistant-links.ts';

/** Real free HTTP reads, no model/uploads/database. The natural oversized
 * case proves the API refusal and public fallback; its workbook exceeds our
 * retained cap. The positive case injects ONLY the API size refusal against a
 * separate real 100k-row public Sheet, then downloads real public bytes. Keep
 * those two claims separate instead of calling the injected refusal real. */
process.loadEnvFile('.env.local');
const out = 'artifacts/qa/public-links', key = process.env.GOOGLE_DRIVE_API_KEY, uid = 'free-public-proof';
await mkdir(out, { recursive: true });
const developer = 'https://archi.ge/en/complex/archi-universe', catalogue = 'https://gumbatiholding.ge/en/apartments';
const large = 'https://docs.google.com/spreadsheets/d/1uahUIUa82J6WetAqtxCM_qgH-YJOagH84AFniIhlAbg/edit';
const positive = 'https://docs.google.com/spreadsheets/d/1yPr_eutYWxUZX5ZhygvaMwi15aLVsjWNs275kQI4Q9A/edit';
async function check(url, mode, stem) {
  const hops = [], html = [], counts = { exportBytes: 0 };
  const io = { resolve: host => lookup(host, { all: true }), fetch: async (...args) => {
    const u = new URL(String(args[0]));
    if (mode === 'injected-size' && u.hostname === 'www.googleapis.com' && u.pathname.endsWith('/export')) {
      hops.push({ host: u.hostname, status: 403, reason: 'exportSizeLimitExceeded', injected: true });
      return Response.json({ error: { errors: [{ reason: 'exportSizeLimitExceeded' }] } }, { status: 403 });
    }
    let r = await fetch(...args);
    const hop = { host: u.hostname, status: r.status, type: r.headers.get('content-type') };
    if (r.headers.get('location')) hop.redirectHost = new URL(r.headers.get('location'), u).hostname;
    if (!r.ok && hop.type?.includes('json')) hop.reason = JSON.stringify(await r.clone().json()).match(/exportSizeLimitExceeded|notFound/)?.[0] ?? 'other';
    hops.push(hop);
    if (r.ok && hop.type?.startsWith('text/html')) html.push(await r.clone().text());
    if (r.ok && u.hostname.endsWith('-sheets.googleusercontent.com')) {
      const upstream = r.body.getReader();
      r = new Response(new ReadableStream({ async pull(c) { const { value, done } = await upstream.read(); if (done) c.close(); else { counts.exportBytes += value.length; c.enqueue(value); } }, cancel: () => upstream.cancel() }), { status: r.status, headers: r.headers });
    }
    return r;
  } };
  let result;
  try {
    const listing = await listAttachmentLinks([url], uid, key, AbortSignal.timeout(120000), io);
    const selected = listing.files.filter(f => f.selected), choice = selectGoogleFiles(selected.map(f => f.ticket), uid, key);
    const files = [];
    for (const file of selected) {
      const response = await downloadGoogleFile(choice.ticket, file.id, uid, key, AbortSignal.timeout(120000), io);
      const bytes = Buffer.from(await response.arrayBuffer());
      await writeFile(out + '/' + stem + (file.name.endsWith('.xlsx') ? '.xlsx' : '.txt'), bytes);
      const summary = { name: file.name, bytes: bytes.length, signature: [...bytes.subarray(0, 4)] };
      if (file.name.endsWith('.xlsx')) {
        const wb = XLSX.read(bytes, { type: 'buffer' });
        summary.sheets = wb.SheetNames.map(name => ({ name, rows: XLSX.utils.decode_range(wb.Sheets[name]['!ref']).e.r + 1 }));
      }
      files.push(summary);
    }
    result = { url, files, hops, ...counts };
  } catch (e) { result = { url, error: e.message, hops, ...counts }; }
  if (html.length) await writeFile(out + '/' + stem + '.html', html[0]);
  return result;
}
const page = await check(developer, 'real', 'developer');
assert.equal(page.files.length, 1); assert.match(await readFile(out + '/developer.txt', 'utf8'), /University Street/);
const refused = await check(catalogue, 'real', 'catalogue'); assert.equal(refused.error, LINK_COPY.catalogue);
const oversized = await check(large, 'real', 'natural-large');
assert.ok(oversized.hops.some(h => h.reason === 'exportSizeLimitExceeded' && !h.injected));
assert.ok(oversized.hops.some(h => h.host.endsWith('-sheets.googleusercontent.com') && h.status === 200));
assert.equal(oversized.error, LINK_COPY.exportLarge); assert.ok(oversized.exportBytes > WORKBOOK_BYTES);
const fallback = await check(positive, 'injected-size', 'fallback-positive');
assert.equal(fallback.files.length, 1); assert.ok(fallback.files[0].sheets.some(s => s.rows >= 100000));
assert.ok(fallback.hops.some(h => h.host.endsWith('-sheets.googleusercontent.com') && h.status === 200));
const report = { at: new Date().toISOString(), page, refused, oversized, fallback, positiveRefusalInjected: true, paidCalls: 0, liveWrites: 0, uploads: 0 };
await writeFile(out + '/real-proof.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
