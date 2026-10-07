// Free local PDF proof. The production geometry is shared; only the Node
// canvas replaces the browser canvas. No uploads, SDK or network requests.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { cutGeometry } from '../lib/assistant-cuts.ts';
const folder = 'C:/Users/admin/Desktop/Cinema City/';
await mkdir('artifacts/qa', { recursive: true });
const proofs = [
  { name: 'Cinema City Price List.pdf', page: 1, id: '401', box: { x: 0.371, y: 0.371, width: 0.188, height: 0.165 } },
  { name: 'Cinema City - Presentation - ENG.pdf', page: 15, id: 'petite-studio', box: { x: 0.055, y: 0.082, width: 0.258, height: 0.397 } },
];
const report = [];
for (const proof of proofs) {
  const task = getDocument({ data: new Uint8Array(await readFile(folder + proof.name)), useSystemFonts: true });
  try {
    const doc = await task.promise, page = await doc.getPage(proof.page), base = page.getViewport({ scale: 1 });
    const fullView = page.getViewport({ scale: 1.1 }), full = createCanvas(Math.ceil(fullView.width), Math.ceil(fullView.height));
    await page.render({ canvas: full, canvasContext: full.getContext('2d'), viewport: fullView, background: 'rgb(255,255,255)' }).promise;
    await writeFile(`artifacts/qa/assistant-2d-b-${proof.id}-page.png`, full.toBuffer('image/png'));
    const geometry = cutGeometry(base.width, base.height, proof.box, proof.id === "401" ? "drawing" : "plan"), canvas = createCanvas(geometry.width, geometry.height);
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: page.getViewport({ scale: geometry.scale }), transform: [1,0,0,1,-geometry.left,-geometry.top], background: 'rgb(255,255,255)' }).promise;
    const bytes = canvas.toBuffer('image/jpeg', 92);
    await writeFile(`artifacts/qa/assistant-2d-b-${proof.id}.jpg`, bytes);
    report.push({ ...proof, pageWidth: base.width, pageHeight: base.height, rotation: page.rotate, geometry, bytes: bytes.length });
  } finally { await task.destroy(); }
}
await writeFile('artifacts/qa/assistant-2d-b-crops.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
