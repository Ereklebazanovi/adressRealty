import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { listAttachmentLinks, selectGoogleFiles, downloadGoogleFile } from '../lib/assistant/google-links.ts';
import { readProjectPage } from '../lib/assistant/project-pages.ts';
import { prepareDroppedFile } from '../lib/assistant-client.ts';
import { publicFetch, boundedText, ioDefault } from '../lib/assistant/link-transport.ts';

/** Free public evidence only, through the production readers. No environment
 * keys, identity, model, uploads or office writers. A local ticket key tests
 * the existing owner/selection/download boundary without a live conversation. */
const out='artifacts/qa/assistant-overhaul',uid='free-overhaul-proof',key='isolated-public-proof-key';
await mkdir(out,{recursive:true});
const cases=[
  ['NEXT',['https://flatshow.property/Tbilisi_Oriental','https://next-property.com/next-oriental']],
  ['Alliance',['https://alliance.ge/ge/projects/alliance-highline/apartments']],
  ['OKTO',['https://oktogroup.ge/en/project/17/plan']],
];
const results=[];
for(const[name,urls]of cases){
  const started=Date.now(),listing=await listAttachmentLinks(urls,uid,key,AbortSignal.timeout(180000));
  const chosen=listing.files.filter(f=>f.selected),selection=selectGoogleFiles(chosen.map(f=>f.ticket),uid,key);
  const downloads=[];
  for(const file of [chosen.find(f=>f.name.endsWith('.csv')),chosen.find(f=>f.photo),chosen.find(f=>f.drawing)].filter(Boolean)){
    const r=await downloadGoogleFile(selection.ticket,file.id,uid,key,AbortSignal.timeout(180000));
    const bytes=Buffer.from(await r.arrayBuffer());let rows;
    if(file.name.endsWith('.csv')){
      const text=bytes.toString('utf8'),parts=await prepareDroppedFile(new File([text],file.name,{type:'text/csv'}),()=>{});
      rows=JSON.parse(parts[0].part.data).sheets[0].rows.length-1;assert.ok(rows>0);
      await writeFile(out+'/'+name.toLowerCase()+'-public.csv',text);
    }
    downloads.push({name:file.name,type:r.headers.get('content-type'),bytes:bytes.length,...(rows?{rows}:{})});
  }
  const catalogue=name==='NEXT'?await readProjectPage(urls[0],AbortSignal.timeout(60000)):null;
  results.push({name,urls,files:listing.files.length,chosen:chosen.length,chosenDrawings:chosen.filter(f=>f.drawing).length,chosenPhotos:chosen.filter(f=>f.photo).length,
    drawingAssignments:catalogue?.apartments?.length??0,downloads,elapsedMs:Date.now()-started});
}
const url=new URL('https://silkdevelopment.com/en/silk-tower');
const html=await boundedText(await publicFetch(url,()=>true,AbortSignal.timeout(45000),ioDefault),4000000,['text/html']);
const pdfs=[...new Set([...html.matchAll(/(?:href|src)=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)].map(m=>new URL(m[1],url).href))];
results.push({name:'Silk Towers',url:url.href,publicPdfLinks:pdfs,note:pdfs.length?'Public PDF candidates only; no model read.':'No public PDF link in the page. The founder PDF is still needed for the real PDF scenario.'});
const report={at:new Date().toISOString(),results,paidCalls:0,liveWrites:0,uploads:0};
await writeFile(out+'/real-public-sources.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
