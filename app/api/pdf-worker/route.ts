import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Local PDF.js worker code only; no documents pass through this route. */
export const runtime = "nodejs";
export async function GET() {
  const source = await readFile(join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"));
  return new Response(source, { headers: { "content-type": "text/javascript", "cache-control": "public, max-age=3600" } });
}
