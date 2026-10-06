/** Selectable text is cheaper only when it carries the page's content. Photos,
 * scanned tables and dense vector drawings still need sight. Coordinates keep
 * table columns and rotated baselines explicit without inventing row values. */
export type PdfTextItem = { str: string; transform: number[]; width?: number; height?: number; hasEOL?: boolean };
export function pdfTextEvidence(items: readonly PdfTextItem[], width: number, height: number, rotation = 0) {
  return JSON.stringify({ pageWidth: width, pageHeight: height, rotation, coordinateOrigin: "bottom-left", items: items.filter(i => i.str.trim()).map(i => ({ text: i.str, x: Math.round(i.transform[4] * 100) / 100, y: Math.round(i.transform[5] * 100) / 100, width: i.width, height: i.height, lineEnd: i.hasEOL ?? false })) });
}
export function pdfNeedsSight(items: readonly PdfTextItem[], operations: readonly number[], codes: Record<string, number>) {
  const text = items.map(i => i.str).join(" ");
  const imageOps = new Set(["paintImageXObject", "paintInlineImageXObject", "paintImageMaskXObject", "paintImageXObjectRepeat", "paintImageMaskXObjectRepeat", "paintInlineImageXObjectGroup", "paintImageMaskXObjectGroup", "shadingFill"].map(key => codes[key]).filter(code => code !== undefined));
  // Even one render/photo is relevant to future picture extraction. Dense
  // paths may encode a plan or a table's availability colours, not decoration.
  const paths = operations.filter(op => op === codes.constructPath).length;
  return text.trim().length < 80 || /\uFFFD/.test(text) || operations.some(op => imageOps.has(op))
    || paths > 80 || (paths > 8 && /floor\s*plan|typical\s*floor|price|ფას|გეგმარ|ნახაზ|цен|планиров|fiyat|qiymət/iu.test(text));
}
