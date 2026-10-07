import { cutGeometry, type CutBox, type CutInput } from "./assistant-cuts";

/** Only the chosen region leaves this device. PDF.js retains vector labels,
 * leader lines and page rotation; extracting just an embedded raster would
 * lose those on apartment drawings. Originals and rendered cuts stay in IDB. */
export async function renderPictureCut(original: File, pageNumber: number, box: CutBox, purpose: CutInput["purpose"]): Promise<File> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/api/pdf-worker";
  const task = pdfjs.getDocument({ data: new Uint8Array(await original.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.numPages) throw new Error("PDF გვერდი ვერ მოიძებნა.");
    const page = await pdf.getPage(pageNumber), base = page.getViewport({ scale: 1 });
    const geometry = cutGeometry(base.width, base.height, box, purpose), viewport = page.getViewport({ scale: geometry.scale });
    const canvas = document.createElement("canvas"); canvas.width = geometry.width; canvas.height = geometry.height;
    try {
      await page.render({ canvas, viewport, transform: [1, 0, 0, 1, -geometry.left, -geometry.top], background: "rgb(255,255,255)" }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("სურათი ვერ მომზადდა.")), "image/jpeg", 0.92));
      if (blob.size > 10_000_000) throw new Error("სურათი მეტისმეტად დიდია. ჩატში უფრო მცირე მონაკვეთი სთხოვეთ.");
      return new File([blob], `${original.name.replace(/\.pdf$/i, "")}-page-${pageNumber}-cut.jpg`, { type: "image/jpeg" });
    } finally { canvas.width = canvas.height = 0; }
  } finally { await task.destroy(); }
}
