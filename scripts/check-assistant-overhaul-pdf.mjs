import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { publicFetch, ioDefault } from '../lib/assistant/link-transport.ts';

/** Download only the publisher's public brochure found by the source proof.
 * The file stays local for the explicitly approved founder PDF test later.
 * No model/file-service call, account or office write is involved. */
const out='artifacts/qa/assistant-overhaul',proof=JSON.parse(await readFile(out+'/real-public-sources.json','utf8'));
const url=proof.results.find(r=>r.name==='Silk Towers').publicPdfLinks[0];assert.ok(url);
const response=await publicFetch(new URL(url),['silkdevelopment.com'],AbortSignal.timeout(60000),ioDefault);
assert.ok(response.headers.get('content-type')?.includes('application/pdf'));
const cap=80*1024*1024;assert.ok(Number(response.headers.get('content-length')??0)<=cap);
const reader=response.body.getReader(),chunks=[];let size=0;
try{while(true){const{done,value}=await reader.read();if(done)break;size+=value.length;assert.ok(size<=cap);chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
const bytes=Buffer.concat(chunks);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
const pdf=await PDFDocument.load(bytes),pages=pdf.getPageCount();assert.ok(pages>0);
await writeFile(out+'/Silk Towers - public brochure.pdf',bytes);
const report={at:new Date().toISOString(),url,bytes:bytes.length,pages,sha256:createHash('sha256').update(bytes).digest('hex'),paidCalls:0,liveWrites:0,uploads:0};
await writeFile(out+'/silk-public-pdf.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
