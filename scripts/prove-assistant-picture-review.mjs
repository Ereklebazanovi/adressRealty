// Free geometry proof from page 1 only. The deliberately bad initial box
// reproduces the label-side half-cut; the mocked review supplies one new box.
import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { cutGeometry } from '../lib/assistant-cuts.ts';
const task=getDocument({data:new Uint8Array(await readFile('C:/Users/admin/Desktop/Cinema City/Cinema City Price List.pdf')),useSystemFonts:true});
const report=[];
try {
  const page=await (await task.promise).getPage(1), base=page.getViewport({scale:1});
  for(const [name,box] of [['before',{x:.371,y:.452,width:.110,height:.065}],['after',{x:.371,y:.367,width:.190,height:.170}]]) {
    const g=cutGeometry(base.width,base.height,box,'drawing'),canvas=createCanvas(g.width,g.height);
    await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport:page.getViewport({scale:g.scale}),transform:[1,0,0,1,-g.left,-g.top],background:'rgb(255,255,255)'}).promise;
    const bytes=canvas.toBuffer('image/jpeg',92); await writeFile(`artifacts/qa/assistant-2e-401-${name}.jpg`,bytes);
    report.push({name,page:1,box,geometry:g,bytes:bytes.length});
  }
} finally { await task.destroy(); }
await writeFile('artifacts/qa/assistant-2e-401-proof.json',JSON.stringify(report,null,2));
console.log('Free local 401 proof: before/after rendered from page 1 with production 4% padding. No upload or model call.');
