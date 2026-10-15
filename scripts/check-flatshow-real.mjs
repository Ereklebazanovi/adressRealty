import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile } from '../lib/assistant/google-links.ts';
import { downloadLinkFile } from '../lib/assistant-link-client.ts';
import { prepareDroppedFile } from '../lib/assistant-client.ts';

/** Public, free reads through the actual signed adapter. No account, model,
 * uploads or database writes. The ticket key is an isolated test value. */
const urls = ['https://flatshow.property/Tbilisi_Oriental#/', 'https://next-property.com/next-oriental'];
const uid = 'flatshow-free-check', key = 'isolated-public-read-ticket-key', out = 'artifacts/qa';
await mkdir(out, { recursive: true });
const listing = await listAttachmentLinks(urls, uid, key, AbortSignal.timeout(120000));
const chosen = listing.files.filter(file => file.selected);
assert.equal(chosen.length, 3);
assert.ok(listing.files.filter(file => file.folder).every(file => !file.selected));
const selection = selectGoogleFiles(chosen.map(file => file.ticket), uid, key);
const files = [];
let table, parking;
for (const file of chosen) {
  const response = await downloadGoogleFile(selection.ticket, file.id, uid, key, AbortSignal.timeout(60000));
  const original = await downloadLinkFile(response, file, AbortSignal.timeout(60000), () => {});
  const parts = await prepareDroppedFile(original, () => {});
  assert.ok(parts.length && parts.every(p => p.part.kind === 'text'));
  const text = await original.text();
  await writeFile(out + '/' + file.name, text);
  if (file.name.endsWith('.csv')) table = JSON.parse(parts[0].part.data).sheets[0].rows.map(row => row.cells);
  if (file.name.includes('source and parking')) parking = text;
  files.push({ name: file.name, bytes: original.size, parts: parts.length, rows: parts.reduce((n, p) => n + p.part.rows, 0) });
}
assert.equal(table.length - 1, 192);
const counts = {};
for (const row of table.slice(1)) counts[row[9]] = (counts[row[9]] ?? 0) + 1;
assert.equal(counts.available, 35);
assert.match(parking, /Total parking spaces \(all statuses\): 60/);
assert.match(parking, /Parking area m2 per space: 13.75/);
assert.match(parking, /Parking price USD per space: 20000/);
assert.ok(table.slice(1).every(row => !/^P\d/i.test(row[0])));
assert.ok((await readFile(out + '/next-oriental - description.txt', 'utf8')).includes('Mtkvari'));
const result = { urls, files, apartmentCount: table.length - 1, counts, parking: { total: 60, areaSqm: 13.75, priceUsd: 20000 }, optionalDrawings: listing.files.filter(file => file.folder).length, paidCalls: 0, liveWrites: 0, uploads: 0 };
await writeFile(out + '/flatshow-real-result.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
