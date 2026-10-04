import { PDFDocument } from "pdf-lib";
import { readXlsxWorkbook, type WorkbookSheet } from "./xlsx-read";
import { initialChoices, openQuestions, proposeWorkbook, type SheetChoice } from "./availability-import";
import { fitWithin, MAX_SOURCE_BYTES } from "./image-shrink";
import { AI_BODY_BYTES, type PackagePart } from "./ai-import";

/**
 * Developer originals stay in this tab. No upload bucket or temporary public
 * URLs: PDFs are copied page by page, images flattened on white, and tables
 * carry actual sheet/row/column coordinates rather than a lossy CSV guess.
 */
export type PackageWorkbook = { fileId: string; name: string; sheets: WorkbookSheet[]; choices: SheetChoice[] };
export type PreparedPackage = { files: { id: string; name: string; original: File; enabled: boolean }[]; parts: PackagePart[]; workbooks: PackageWorkbook[]; excludedParts?: string[] };
const LIMIT_BINARY = 2_600_000;
const LIMIT_TEXT = 180_000;
function base64(bytes: Uint8Array) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
async function jpeg(bitmap: ImageBitmap, edge = 2400, quality = 0.86): Promise<Blob> {
  const size = fitWithin(bitmap.width, bitmap.height, edge), canvas = document.createElement("canvas");
  canvas.width = size.width; canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("სურათის მომზადება ვერ მოხერხდა.");
  // White is an image ground, not a brand colour. Transparency must not turn
  // a floor plan black when its original PNG is encoded as a JPEG.
  context.fillStyle = "white"; context.fillRect(0, 0, size.width, size.height);
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("სურათი ვერ მომზადდა.")), "image/jpeg", quality));
}
export async function flattenPackageImage(file: Blob): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    for (const edge of [2400, 2000, 1600]) {
      const blob = await jpeg(bitmap, edge);
      if (blob.size <= LIMIT_BINARY) return new File([blob], "drawing.jpg", { type: "image/jpeg" });
    }
  } finally { bitmap.close(); }
  throw new Error("სურათი მეტისმეტად დიდია. უფრო მცირე ასლი აირჩიეთ.");
}
export async function renderPackagePage(file: File, pageNumber: number): Promise<File> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/api/pdf-worker";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(pageNumber), base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("ნახაზის მომზადება ვერ მოხერხდა.");
    await page.render({ canvas, canvasContext: context, viewport, background: "rgb(255,255,255)" }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("გვერდი ვერ მომზადდა.")), "image/jpeg", 0.9));
    return flattenPackageImage(blob);
  } finally { await task.destroy(); }
}
export async function readPackageWorkbook(file: File): Promise<WorkbookSheet[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.xlsx$/i.test(file.name) && bytes.length <= 2 * 1024 * 1024) {
    try { return await readXlsxWorkbook(bytes); } catch { /* Other valid Excel formats use the official SheetJS reader. */ }
  }
  if (file.size > 8 * 1024 * 1024) throw new Error("ცხრილი 8 მბ-ზე დიდია. მხოლოდ საჭირო ფურცლები დატოვეთ.");
  const XLSX = await import("xlsx");
  const csv=/\.csv$/i.test(file.name);
  let input: Uint8Array|string=bytes;
  if(csv) {
    // SheetJS interprets an unmarked CSV byte array as Latin-1. Decode UTF-8
    // explicitly or Russian/Turkish headers become mojibake before mapping.
    try {input=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch {throw new Error("CSV-ის ტექსტი ვერ წავიკითხეთ. Excel-ში CSV UTF-8 ფორმატით შეინახეთ და თავიდან აირჩიეთ.");}
  }
  const workbook = XLSX.read(input, { type: csv ? "string" : "array", cellDates: true, cellStyles: true, sheetRows: 3001, raw: true });
  return workbook.SheetNames.map((name, index) => {
    const sheet = workbook.Sheets[name];
    const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null, raw: true, blankrows: true });
    if (raw.length > 3000 || raw.some(row => row.length > 100)) throw new Error("ცხრილში ძალიან ბევრი რიგი ან სვეტია. დაყავით ფაილი.");
    const dates = new Set<string>(), colouredRows = new Set<number>();
    const rows = raw.map((row, r) => row.map((cell, c) => {
      if (cell instanceof Date) { dates.add(`${r}:${c}`); return cell.toISOString(); }
      const value = sheet[XLSX.utils.encode_cell({ r, c })];
      if (value?.s?.fgColor || value?.s?.bgColor) colouredRows.add(r);
      if (value?.f && value.v === undefined) return "#FORMULA_NO_RESULT";
      return typeof cell === "string" || typeof cell === "number" ? cell : null;
    }));
    return { name, rows, dates, colouredRows, hidden: Boolean(workbook.Workbook?.Sheets?.[index]?.Hidden) };
  });
}
export function tableParts(workbook: PackageWorkbook): PackagePart[] {
  const parts: PackagePart[] = [];
  let batch: unknown[] = [], length = 0;
  const flush = () => { if (batch.length) parts.push({ id: `${workbook.fileId}-table-${parts.length}`, fileId: workbook.fileId, name: workbook.name, kind: "text", mediaType: "text/plain", data: JSON.stringify({ sheets: batch }), page: 0, rows: 0 }); batch = []; length = 0; };
  workbook.sheets.forEach((sheet, index) => {
    const choice = workbook.choices[index];
    // Hidden and template examples start excluded; the office can include
    // any of them. Every selected sheet is sent with its original coordinates.
    if (!choice.enabled) return;
    // Excel's used range includes formatting hundreds of rows below the last
    // apartment. Sending those empty cells cost more than the actual figures
    // in the first real package. Keep original row coordinates, including
    // gaps, so removing empty rows never changes a source citation or mapping.
    const entry = { name: sheet.name, hidden: sheet.hidden, selected: true, rows: sheet.rows.map((cells, row) => ({ row: row + 1, cells, dates: [...sheet.dates].filter(v => v.startsWith(`${row}:`)), coloured: sheet.colouredRows.has(row) })).filter(({ cells }) => cells.some(cell => typeof cell === "number" || (typeof cell === "string" && cell.trim().length > 0))) };
    const text = JSON.stringify(entry);
    if (text.length > LIMIT_TEXT) {
      flush();
      // Repeat the original headings in each part, preserving original row
      // numbers. The reader maps columns; repeated rows are never imported.
      const head=entry.rows.slice(0,Math.max(30,choice.headerRow+1));
      let chunk=[...head],size=JSON.stringify(head).length;
      for(const row of entry.rows.slice(head.length)) {
        const length=JSON.stringify(row).length;
        if(size+length>LIMIT_TEXT){batch=[{...entry,rows:chunk}];flush();chunk=[...head];size=JSON.stringify(head).length;}
        chunk.push(row);size+=length;
      }
      if(chunk.length){batch=[{...entry,rows:chunk}];flush();}
      return;
    }
    if (length + text.length > LIMIT_TEXT) flush();
    batch.push(entry); length += text.length;
  }); flush();
  return parts;
}
export function selectedParts(pkg: PreparedPackage) {
  const enabled = new Set(pkg.files.filter(f => f.enabled).map(f => f.id));
  return [...pkg.parts.filter(p => enabled.has(p.fileId) && !pkg.excludedParts?.includes(p.id)), ...pkg.workbooks.filter(w => enabled.has(w.fileId)).flatMap(tableParts)];
}
export function freeWorkbook(pkg: PreparedPackage) {
  const files = pkg.files.filter(f => f.enabled), books = pkg.workbooks.filter(w => files.some(f => f.id === w.fileId));
  if (!files.length || books.length !== files.length) return null;
  const sheets = books.flatMap(w => w.sheets.map(s => ({ ...s, name: books.length > 1 ? `${w.name} / ${s.name}` : s.name }))), choices = books.flatMap(w => w.choices);
  if (openQuestions(sheets, choices).length || proposeWorkbook(sheets, choices).issues.length) return null;
  return { sheets, choices, name: files.map(f => f.name).join(", ").slice(0, 200) };
}
export const packageFileKey = (file: File) => JSON.stringify([file.name, file.size, file.lastModified]);
export function addedPackageFiles(pkg: PreparedPackage | null, incoming: readonly File[]) {
  const seen = new Set(pkg?.files.map(f => packageFileKey(f.original)));
  return incoming.filter(file => { const key = packageFileKey(file); if (seen.has(key)) return false; seen.add(key); return true; });
}
export function removePackageFile(pkg: PreparedPackage, id: string): PreparedPackage {
  const removed = new Set(pkg.parts.filter(p => p.fileId === id).map(p => p.id));
  return { files: pkg.files.filter(f => f.id !== id), parts: pkg.parts.filter(p => p.fileId !== id), workbooks: pkg.workbooks.filter(w => w.fileId !== id), excludedParts: pkg.excludedParts?.filter(p => !removed.has(p)) };
}
/** Prepare only additions. Existing page/sheet selections and source ids survive
 * another drop, and a failed PDF addition leaves the earlier package intact.
 */
export async function appendPackage(pkg: PreparedPackage | null, incoming: readonly File[], progress: (message: string) => void) {
  const additions = addedPackageFiles(pkg, incoming);
  if (!additions.length) return pkg;
  const originals = [...(pkg?.files.map(f => f.original) ?? []), ...additions];
  validatePackageFiles(originals);
  const names = new Set(pkg?.files.map(f => f.name));
  const prepared = await preparePackage(additions, progress, names);
  const combined = { files: [...(pkg?.files ?? []), ...prepared.files], parts: [...(pkg?.parts ?? []), ...prepared.parts], workbooks: [...(pkg?.workbooks ?? []), ...prepared.workbooks], excludedParts: pkg?.excludedParts };
  validatePreparedPackage(combined);
  return combined;
}
function validatePackageFiles(files: readonly File[]) {
  if (!files.length || files.length > 60 || files.reduce((n, f) => n + f.size, 0) > 160 * 1024 * 1024 || files.some(f => f.size > MAX_SOURCE_BYTES)) throw new Error("პაკეტი მეტისმეტად დიდია. ერთ ჯერზე ნაკლები ფაილი აირჩიეთ.");
}
export async function preparePackage(files: File[], progress: (message: string) => void, names = new Set<string>()): Promise<PreparedPackage> {
  files = addedPackageFiles(null, files);
  validatePackageFiles(files);
  const pkg: PreparedPackage = { files: files.map(original => {
    // Different versions with the same filename are real additions. Distinct
    // source labels keep their contradictory rows distinguishable in review.
    let name = original.name, version = 1;
    while (names.has(name)) name = `${original.name} (${++version})`;
    names.add(name);
    return { original, id: `file-${crypto.randomUUID()}`, name, enabled: true };
  }), parts: [], workbooks: [] };
  for (const f of pkg.files) {
    progress(`მზადდება: ${f.name}`);
    if (/\.(xlsx|xls|csv)$/i.test(f.original.name)) {
      const sheets = await readPackageWorkbook(f.original);
      pkg.workbooks.push({ fileId: f.id, name: f.name, sheets, choices: initialChoices(sheets) });
    } else if (/\.pdf$/i.test(f.original.name)) {
      let pdf: PDFDocument;
      try { pdf = await PDFDocument.load(await f.original.arrayBuffer()); } catch { throw new Error(`${f.name}: PDF ვერ გაიხსნა. დაცვა მოხსენით ან სხვა ასლი აირჩიეთ.`); }
      if (pdf.getPageCount() > 100) throw new Error(`${f.name}: 100 გვერდზე მეტია. საჭირო გვერდები ცალკე ფაილად შეინახეთ.`);
      for (let page = 0; page < pdf.getPageCount(); page++) {
        const one = await PDFDocument.create(); const [copied] = await one.copyPages(pdf, [page]); one.addPage(copied);
        let bytes = await one.save(), kind: PackagePart["kind"] = "pdf";
        if (bytes.length > LIMIT_BINARY) { bytes = new Uint8Array(await (await renderPackagePage(f.original, page + 1)).arrayBuffer()); kind = "image"; }
        pkg.parts.push({ id: `${f.id}-page-${page + 1}`, fileId: f.id, name: f.name, page: page + 1, rows: 50, kind, mediaType: kind === "pdf" ? "application/pdf" : "image/jpeg", data: base64(bytes) });
      }
    } else if (/\.(png|jpe?g|webp)$/i.test(f.original.name)) {
      const image = await flattenPackageImage(f.original);
      pkg.parts.push({ id: `${f.id}-image`, fileId: f.id, name: f.name, page: 1, rows: 50, kind: "image", mediaType: "image/jpeg", data: base64(new Uint8Array(await image.arrayBuffer())) });
    } else throw new Error(`${f.name}: აირჩიეთ Excel, CSV, PDF ან სურათი.`);
  }
  validatePreparedPackage(pkg);
  return pkg;
}
function validatePreparedPackage(pkg: PreparedPackage) {
  const parts = selectedParts(pkg);
  if (parts.reduce((n,p)=>n+p.data.length,0)>120_000_000) throw new Error("მომზადებული პაკეტი მეტისმეტად დიდია. ნაკლები ფაილი აირჩიეთ.");
  if (parts.some(p => new TextEncoder().encode(JSON.stringify(p)).length > AI_BODY_BYTES - 20000)) throw new Error("ერთ-ერთი ნაწილი მეტისმეტად დიდია. მცირე ასლი აირჩიეთ.");
}
