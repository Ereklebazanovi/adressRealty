// Read-only local evidence inspection. No SDK, Cloudinary or network path.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument } from 'pdf-lib';
import { createCanvas } from '@napi-rs/canvas';
import { pdfNeedsSight, pdfTextEvidence } from '../lib/assistant-pdf.ts';
import { MAX_SOURCE_BYTES } from '../lib/image-shrink.ts';
const folder = 'C:/Users/admin/Desktop/Cinema City/';
const results = [];
await mkdir('artifacts/qa', {recursive:true});
for (const name of ['Cinema City Price List.pdf', 'Cinema City - Presentation - ENG.pdf', 'Brochure. Cinema City by NEXT.pdf']) {
  const bytes = new Uint8Array(await readFile(folder + name));
  const original = await PDFDocument.load(bytes);
  const task = getDocument({data: bytes.slice(), useSystemFonts: true});
  const pdf = await task.promise, pages = [];
  for (let n=1;n<=pdf.numPages;n++) {
    const page = await pdf.getPage(n), text = await page.getTextContent(), ops = await page.getOperatorList();
    const counts = {};
    for (const op of ops.fnArray) { const key = Object.keys(OPS).find(key=>OPS[key]===op); counts[key]=(counts[key]??0)+1; }
    const items = text.items.filter(i=>'str' in i), viewport = page.getViewport({scale:1});
    const visual = pdfNeedsSight(items, ops.fnArray, OPS), evidence = pdfTextEvidence(items, viewport.width, viewport.height, page.rotate);
    const copy = await PDFDocument.create(); const [copied] = await copy.copyPages(original,[n-1]); copy.addPage(copied);
    const originalBytes = (await copy.save()).length;
    pages.push({page:n, text:items.map(i=>i.str).join(' '), counts, visual, originalBytes, textBytes:Buffer.byteLength(evidence), textTokensEstimate:Math.ceil(evidence.length/4)});
    if (name === 'Cinema City - Presentation - ENG.pdf' && n === 21 || name === 'Cinema City Price List.pdf' && n === 1) {
      const view = page.getViewport({scale:1.5}), canvas = createCanvas(Math.ceil(view.width),Math.ceil(view.height));
      await page.render({canvas, canvasContext:canvas.getContext('2d'), viewport:view, background:'rgb(255,255,255)'}).promise;
      await writeFile(`artifacts/qa/assistant-2d-${n===21?'text-page':'visual-price-page'}.png`,canvas.toBuffer('image/png'));
    }
  }
  results.push({name,originalFileBytes:bytes.length,withinExistingFileLimit:bytes.length<=MAX_SOURCE_BYTES,pages}); await task.destroy();
}
await writeFile('artifacts/qa/assistant-2d-pdf-inspection.json', JSON.stringify(results,null,2));
const summary = results.map(r=>({name:r.name, originalFileBytes:r.originalFileBytes, withinExistingFileLimit:r.withinExistingFileLimit, pages:r.pages.length, visualPages:r.pages.filter(p=>p.visual).length, textPages:r.pages.filter(p=>!p.visual).map(p=>({page:p.page,pdfBytes:p.originalBytes,textBytes:p.textBytes,textTokensEstimate:p.textTokensEstimate})), visualPartReservationTokensBefore:r.pages.length*6000, visualPartReservationTokensAfter:r.pages.filter(p=>p.visual).length*6000, estimatedTextTokens:r.pages.filter(p=>!p.visual).reduce((n,p)=>n+p.textTokensEstimate,0)}));
await writeFile('artifacts/qa/assistant-2d-pdf-savings.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
