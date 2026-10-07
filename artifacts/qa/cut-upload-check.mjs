// Real contract only: one tiny chosen JPEG per access path, always deleted.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const env = readFileSync(new URL('../../.env.local', import.meta.url), 'utf8');
for (const line of env.split(/\r?\n/)) { const m = line.match(/^(NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME|CLOUDINARY_API_KEY|CLOUDINARY_API_SECRET)=(.*)$/); if (m) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, ''); }
const { cutAssets } = await import('../../lib/assistant/cut-assets.ts');
const assets = cutAssets();
const output=[],print=console.log;
console.log=(...args)=>{const line=args.join(' ');output.push(line);print(line);writeFileSync('artifacts/qa/stage-2e-check-3.txt',output.join('\n')+'\n');};
const jpeg = await sharp({ create: { width: 16, height: 8, channels: 3, background: 'white' } }).jpeg().toBuffer();
let derivativeBytes = 0;
for (const deliveryType of ['upload', 'authenticated']) {
  const cut = { publicId: `address-realty/projects/assistant/qa-stage-2e/${Date.now()}-${deliveryType}`, deliveryType, url: '' };
  const ticket = assets.ticket(cut); let uploaded = false;
  try {
    const form = new FormData(); form.append('file', new Blob([jpeg], { type: 'image/jpeg' }), 'cut.jpg');
    for (const [k, v] of Object.entries({ api_key: ticket.apiKey, timestamp: ticket.timestamp, signature: ticket.signature, type: ticket.deliveryType, public_id: ticket.publicId, overwrite: 'false', format: ticket.format })) form.append(k, String(v));
    const response = await fetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/image/upload`, { method: 'POST', body: form });
    assert.equal(response.status, 200, 'signed upload status'); uploaded = true; const body = await response.json();
    cut.url = assets.verify(cut, { public_id: body.public_id, version: body.version, signature: body.signature });
    assert.equal(await assets.find(cut), cut.url);
    const original = await fetch(cut.url); assert.equal(original.status, deliveryType === 'upload' ? 200 : 401);
    const image = await assets.reviewImage(cut, AbortSignal.timeout(30000)), bytes = Buffer.from(image.source.data, 'base64'), meta = await sharp(bytes).metadata();
    assert.ok(meta.width <= 768 && meta.height <= 768); assert.equal(meta.format, 'jpeg'); derivativeBytes += bytes.length;
    await assert.rejects(assets.reviewImage({ ...cut, url: cut.url + '?foreign=1' }, AbortSignal.timeout(1000)));
    console.log(`${deliveryType}: upload 200; receipt verified; exact original found; unsigned original ${original.status}; review derivative ${meta.width}x${meta.height} JPEG ${bytes.length} bytes; substituted URL refused`);
  } finally {
    if (uploaded) { await assets.delete(cut); assert.equal(await assets.find(cut), null); console.log(`${deliveryType}: test original and derivatives deleted; find returned null`); }
  }
}
console.log(`Review credit estimate: 2 new derivatives = 0.002 transformation credits; ${derivativeBytes} delivered derivative bytes, plus tiny temporary storage. No paid inference.`);
