import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile } from '../lib/assistant/google-links.ts';
import { downloadLinkFile } from '../lib/assistant-link-client.ts';
/** Public originals through the production adapter only. No identity lookup,
 * Firestore writes, upload service or model service is called. Tickets stay
 * in memory; output contains public filenames, dimensions and hashes only. */
const env=await readFile('.env.local','utf8'),key=env.match(/^GOOGLE_DRIVE_API_KEY\s*=\s*["']?([^\r\n"']+)/m)?.[1];
assert.ok(key,'GOOGLE_DRIVE_API_KEY missing: stop and ask the user');
const links=JSON.parse(await readFile('artifacts/qa/founder-part-3-links.json','utf8')),uid='qa-public-original-check';
const listing=await listAttachmentLinks(links.map(l=>l.url),uid,key,AbortSignal.timeout(240000));
assert.equal(listing.files.length,10);assert.ok(listing.files.every(f=>f.selected&&!f.disabled));
const selection=selectGoogleFiles(listing.files.map(f=>f.ticket),uid,key),rows=[],output=[];
for(const [i,file] of listing.files.entries()){
 const response=await downloadGoogleFile(selection.ticket,file.id,uid,key,AbortSignal.timeout(60000));
 const original=await downloadLinkFile(response,file,AbortSignal.timeout(60000),()=>{}),bytes=Buffer.from(await original.arrayBuffer()),meta=await sharp(bytes).metadata();
 assert.equal(meta.format,'jpeg');assert.ok(meta.width>0&&meta.height>0);assert.equal(file.name,new URL(links[i].url).pathname.split('/').at(-1));
 const row={number:links[i].number,url:links[i].url,name:original.name,status:response.status,mime:original.type,bytes:original.size,width:meta.width,height:meta.height,sha256:createHash('sha256').update(bytes).digest('hex')};rows.push(row);
 const line='№'+row.number+' '+row.name+': HTTP '+row.status+'; '+row.mime+'; '+row.bytes+' bytes; '+row.width+'x'+row.height+'; SHA-256 '+row.sha256;console.log(line);output.push(line);
}
output.push('Real public originals accepted: '+rows.length+'; total '+rows.reduce((n,r)=>n+r.bytes,0)+' bytes.','One combined listing: 10 files, all preselected.','Owner-bound signed selection; HTTPS/manual redirect/DNS refusal/MIME/signature/size/stream checks applied.','Paid model calls: 0; live project/board/draft writes: 0; uploads: 0.');
console.log(output.slice(-4).join('\n'));await writeFile('artifacts/qa/founder-part-3-real.txt',output.join('\n')+'\n');await writeFile('artifacts/qa/founder-part-3-real.json',JSON.stringify(rows,null,2)+'\n');
