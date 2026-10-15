import "server-only";
import { publicFetch, type GoogleIO } from "./link-transport";

/** Drive's 10 MB export limit can reject a Sheet whose ordinary compressed
 * XLSX still fits our 8 MiB workbook cap. Only that named refusal enables this
 * public, cookie/key-free endpoint. Its generated download redirects use the
 * doc-<shard>-<shard>-sheets.googleusercontent.com host shape, not a wildcard
 * googleusercontent allowance. Every hop is DNS/public-address checked; the
 * caller still enforces XLSX MIME, PK signature, size and complete streams. */
export function sheetExportHost(host: string) {
  return host === "docs.google.com" || /^doc-[a-z0-9]+-[a-z0-9]+-sheets\.googleusercontent\.com$/.test(host);
}
export async function publicSheetExport(id: string, resourceKeys: string, signal: AbortSignal, io: GoogleIO) {
  const url = new URL("https://docs.google.com/spreadsheets/d/" + encodeURIComponent(id) + "/export");
  url.searchParams.set("format", "xlsx");
  const resourceKey = resourceKeys.split(",").find(item => item.startsWith(id + "/"))?.split("/")[1];
  if (resourceKey) url.searchParams.set("resourcekey", resourceKey);
  return publicFetch(url, sheetExportHost, signal, io);
}
