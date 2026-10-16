import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { LINK_COPY, PHOTO_BYTES, PHOTO_MIN_BYTES, fileCap, parseGoogleLink, parseDeveloperLink, parseCatalogueLink, parseProjectPageLink, parsePublicPageLink, DEVELOPER_FILE_HOSTS, selectionProblem, type GoogleLink, type LinkFile, type LinkListing } from "../assistant-links";
import { LinkError, privateAddress, ioDefault, publicFetch, type GoogleIO } from "./link-transport";
import { readProjectPage } from "./project-pages";
import { readDeveloperPage } from "./developer-pages";
import { publicSheetExport } from "./google-sheet-export";
import { readAlliancePage } from "./alliance-pages";
import { readOktoPage } from "./okto-pages";
export { LinkError, privateAddress, type GoogleIO } from "./link-transport";

/** Google/original/structured publishers retain fixed hosts. Generic public
 * HTML and the size-refused Sheet export have separate public-DNS transports.
 * Signed selections and transient streams keep every adapter out of storage
 * and model paths. DNS pinning was explicitly rejected by the office. */
const HOSTS = new Set(["www.googleapis.com", "drive.google.com", "docs.google.com", "drive.usercontent.google.com"]);
const SHEET = "application/vnd.google-apps.spreadsheet", FOLDER = "application/vnd.google-apps.folder";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const FIELDS = "id,name,mimeType,size,modifiedTime,resourceKey,version,capabilities(canDownload)";
type Metadata = { id: string; name: string; mimeType: string; size?: string; modifiedTime: string; resourceKey?: string; version?: string; capabilities?: { canDownload?: boolean } };
type Source = { meta: Metadata; resourceKeys: string; url?: string; page?: { url: string; name: string }; discovered?: boolean; photo?: boolean };
type Ticket = { uid: string; expires: number; kind: "file" | "selection"; sources: Source[] };
export function allowedGoogleURL(value: string) {
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || isIP(u.hostname.replace(/^\[|\]$/g,"")) || !HOSTS.has(u.hostname)) throw new LinkError(LINK_COPY.private);
  return u;
}
function configured(key: string) { if (!key.trim()) throw new LinkError(LINK_COPY.setup, 503); }
function seal(payload: Ticket, key: string) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return data + "." + createHmac("sha256", key).update("assistant-google-selection-v1:" + data).digest("base64url");
}
function unseal(value: unknown, uid: string, key: string, kind: Ticket["kind"], now: number): Ticket {
  configured(key);
  if (typeof value !== "string" || value.length > 100_000) throw new LinkError(LINK_COPY.changed);
  const [data, signature, extra] = value.split(".");
  const expected = createHmac("sha256", key).update("assistant-google-selection-v1:" + data).digest();
  const actual = Buffer.from(signature ?? "", "base64url");
  if (extra || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new LinkError(LINK_COPY.changed);
  let parsed: Ticket;
  try { parsed = JSON.parse(Buffer.from(data,"base64url").toString("utf8")); } catch { throw new LinkError(LINK_COPY.changed); }
  if (parsed.uid !== uid || parsed.kind !== kind || !Number.isFinite(parsed.expires) || parsed.expires <= now || !Array.isArray(parsed.sources) || !parsed.sources.length || parsed.sources.length > 60) throw new LinkError(LINK_COPY.changed, 403);
  return parsed;
}
async function googleFetch(url: URL, key: string, resourceKeys: string, signal: AbortSignal, io: GoogleIO) {
  for (let hop = 0; hop <= 4; hop++) {
    allowedGoogleURL(url.href);
    const headers: Record<string,string> = { "accept-encoding": "identity" };
    if (url.hostname === "www.googleapis.com") headers["X-Goog-Api-Key"] = key;
    if (resourceKeys) headers["X-Goog-Drive-Resource-Keys"] = resourceKeys;
    const response = await io.fetch(url.href, { headers, redirect: "manual", cache: "no-store", signal });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location"); await response.body?.cancel();
      if (!location || hop === 4) throw new LinkError(LINK_COPY.private);
      url = allowedGoogleURL(new URL(location, url).href);
      const addresses = await io.resolve(url.hostname);
      if (!addresses.length || addresses.some(a => privateAddress(a.address))) throw new LinkError(LINK_COPY.private);
      continue;
    }
    if (!response.ok) {
      // Classify Google's bounded reason codes, never expose its diagnostic
      // body, URL or key. Quota/configuration errors are not sharing failures.
      let reason="";const reader=response.body?.getReader();
      if(reader){let text="",bytes=0;const decoder=new TextDecoder();try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>16_000)break;text+=decoder.decode(value,{stream:true});}reason=text;}catch{}finally{await reader.cancel().catch(()=>{});}}
      if(/keyInvalid|API_KEY_INVALID|API_KEY_SERVICE_BLOCKED|accessNotConfigured|SERVICE_DISABLED|API key not valid/i.test(reason))throw new LinkError(LINK_COPY.setup,503);
      if(/quotaExceeded|rateLimitExceeded|userRateLimitExceeded|RESOURCE_EXHAUSTED/i.test(reason)||response.status===429||response.status>=500)throw new LinkError(LINK_COPY.temporary,503);
      if(/exportSizeLimitExceeded|too large to be exported/i.test(reason))throw new LinkError(LINK_COPY.exportLarge);
      if(/cannotDownloadFile|fileNotDownloadable|cannotExportFile|downloadRestricted|cannotCopyFile/i.test(reason))throw new LinkError(LINK_COPY.noDownload);
      throw new LinkError([401,403,404].includes(response.status)?LINK_COPY.private:LINK_COPY.temporary);
    }
    return response;
  }
  throw new LinkError(LINK_COPY.private);
}
async function googleJSON(url: URL, key: string, keys: string, signal: AbortSignal, io: GoogleIO) {
  const response = await googleFetch(url,key,keys,signal,io);
  if (!response.headers.get("content-type")?.toLowerCase().startsWith("application/json")) { await response.body?.cancel(); throw new LinkError(LINK_COPY.temporary); }
  const reader = response.body?.getReader(); if (!reader) throw new LinkError(LINK_COPY.temporary);
  let text = "", bytes = 0; const decoder = new TextDecoder();
  try { while (true) { const { value, done } = await reader.read(); if (done) break; bytes += value.length; if (bytes > 300_000) throw new LinkError(LINK_COPY.folders); text += decoder.decode(value,{stream:true}); } text += decoder.decode(); return JSON.parse(text); }
  finally { await reader.cancel().catch(()=>{}); }
}
function apiURL(id?: string) { return new URL("https://www.googleapis.com/drive/v3/files" + (id ? "/" + encodeURIComponent(id) : "")); }
async function metadata(link: GoogleLink, key: string, keys: string, signal: AbortSignal, io: GoogleIO): Promise<Metadata> {
  const url = apiURL(link.id); url.searchParams.set("fields",FIELDS); url.searchParams.set("supportsAllDrives","true");
  return checkedMetadata(await googleJSON(url,key,keys,signal,io));
}
function checkedMetadata(input: unknown): Metadata {
  const m = input as Metadata;
  if (!m || m.resourceKey && !/^[\w-]{10,200}$/.test(m.resourceKey) || !/^[\w-]{10,200}$/.test(m.id) || typeof m.name !== "string" || !m.name.trim() || typeof m.mimeType !== "string" || !Number.isFinite(Date.parse(m.modifiedTime)) || (m.size !== undefined && !/^\d+$/.test(m.size))) throw new LinkError(LINK_COPY.temporary);
  return { ...m, name: m.name.replace(/[\u0000-\u001f\u007f/\\]/g,"_").slice(0,180) };
}
/** Drive names often lack an extension (NEXT's current Tbilisi Downtown price
 * list, 2026-10-08, was "Commercial Proposal, TB Downtown"). Google's MIME type
 * names the format; the download is still checked against the file signature. */
const EXTENSIONS: Record<string, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", [XLSX]: ".xlsx", "application/vnd.ms-excel": ".xls", "text/csv": ".csv" };
function fileName(m: Metadata) {
  if (m.mimeType === SHEET) return m.name.replace(/\.xlsx$/i,"") + ".xlsx";
  const extension = EXTENSIONS[m.mimeType.toLowerCase()];
  return extension && !/\.(pdf|xlsx|xls|csv|png|jpe?g|webp)$/i.test(m.name) ? m.name + extension : m.name;
}
/** A developer's "OLD price" folder sits beside the current list (Tbilisi
 * Downtown, 2026-10-08). Its files stay listed but start unchecked, like contracts. */
const OUTDATED = /\b(old|archive|previous)\b|ძველ|არქივ|стар|архив|eski|köhnə/i;
function asFile(source: Source, folder: string, uid: string, key: string, now: number, outdated = false): LinkFile {
  const m = source.meta, sheet = m.mimeType === SHEET;
  const name = fileName(m);
  const size = sheet ? null : m.size === undefined ? null : Number(m.size);
  let disabled: string | undefined;
  if (m.mimeType.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi)$/i.test(name)) disabled = LINK_COPY.video;
  else if (!/\.(pdf|xlsx|xls|csv|png|jpe?g|webp)$/i.test(name) && !(source.page && /\.txt$/i.test(name)) || m.mimeType.startsWith("application/vnd.google-apps.") && !sheet) disabled = LINK_COPY.unsupported;
  else if (!sheet && !source.url && size === null) disabled = LINK_COPY.changed;
  else if (size !== null && size > fileCap({ name,mime:m.mimeType })) disabled = fileCap({name,mime:m.mimeType}) < 80*1024*1024 ? LINK_COPY.workbook : LINK_COPY.large;
  else if (m.capabilities?.canDownload === false) disabled = LINK_COPY.private;
  return { id:m.id,name,mime:m.mimeType,size,modified:Date.parse(m.modifiedTime),folder,disabled,selected:!disabled && (!!source.url || !outdated && !/contract|agreement|ხელშეკრულ|договор|sözleşme|müqavilə/i.test(name)),...(source.discovered && source.url ? { drawing: source.url } : {}),...(source.photo ? { photo: true } : {}),ticket: disabled ? "" : seal({uid,expires:now+600_000,kind:"file",sources:[source]},key) };
}
export async function listGoogleLink(value: string, uid: string, key: string, signal: AbortSignal, io = ioDefault, now = Date.now()): Promise<LinkListing> {
  configured(key); const link = parseGoogleLink(value); if (!link) throw new LinkError(LINK_COPY.private);
  const keys = link.resourceKey ? link.id + "/" + link.resourceKey : "";
  const root = await metadata(link,key,keys,signal,io), files: LinkFile[] = [], folders: LinkListing["folders"] = [];
  if (root.mimeType !== FOLDER) return { name:root.name,files:[asFile({meta:root,resourceKeys:keys},"",uid,key,now)],folders };
  let seen = 0;
  // Two folder levels below the link: a developer's project folder keeps its
  // photos in Photos/exterior (Tbilisi Downtown, 2026-10-08), out of reach at one.
  async function children(parent: Metadata, folder: string, depth: number, inheritedKeys: string, path: string) {
    let page = "";
    do {
      const url = apiURL(); url.searchParams.set("q", "'" + parent.id + "' in parents and trashed = false"); url.searchParams.set("fields","nextPageToken,files(" + FIELDS + ")"); url.searchParams.set("pageSize","100"); url.searchParams.set("supportsAllDrives","true"); url.searchParams.set("includeItemsFromAllDrives","true"); if(page)url.searchParams.set("pageToken",page);
      const data = await googleJSON(url,key,inheritedKeys,signal,io);
      if (!Array.isArray(data.files) || data.nextPageToken && typeof data.nextPageToken !== "string") throw new LinkError(LINK_COPY.temporary);
      for (const raw of data.files) {
        if (++seen > 500) throw new LinkError(LINK_COPY.folders);
        const m = checkedMetadata(raw), childKeys = [inheritedKeys, m.resourceKey ? m.id + "/" + m.resourceKey : ""].filter(Boolean).join(",");
        if (m.mimeType === FOLDER) {
          const named = path ? path + " / " + m.name : m.name;
          folders.push({id:m.id,name:named,deeper:depth>=2});
          if (depth < 2) await children(m,m.id,depth+1,childKeys,named);
        } else files.push(asFile({meta:m,resourceKeys:childKeys},folder,uid,key,now,OUTDATED.test(path)));
      }
      if (data.nextPageToken === page) throw new LinkError(LINK_COPY.folders);
      page = data.nextPageToken ?? "";
    } while(page);
  }
  await children(root,"",0,keys,"");
  // A whole project folder preselects far beyond one link's allowance; the
  // office would untick dozens of files. Then it starts empty and they choose.
  if (selectionProblem(files.filter(f=>f.selected))) for (const f of files) f.selected = false;
  return { name:root.name,files,folders };
}
/** Direct originals share the same signed selection and checked stream. No
 * Google key/header is forwarded here. DNS is refusal-only, never pinned. */
async function developerFetch(url: URL, signal: AbortSignal, io: GoogleIO, method = "GET") {
  for (let hop = 0; hop <= 4; hop++) {
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443" || !DEVELOPER_FILE_HOSTS.includes(url.hostname)) throw new LinkError(LINK_COPY.developer);
    const addresses = await io.resolve(url.hostname);
    if (!addresses.length || addresses.some(a => privateAddress(a.address))) throw new LinkError(LINK_COPY.developer);
    const response = await io.fetch(url.href, { method, headers: { "accept-encoding": "identity" }, redirect: "manual", cache: "no-store", signal });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location"); await response.body?.cancel();
      if (!location || hop === 4) throw new LinkError(LINK_COPY.developer);
      url = new URL(location, url); continue;
    }
    if (method === "HEAD" && response.status === 405) { await response.body?.cancel(); return developerFetch(url, signal, io); }
    if (!response.ok) { await response.body?.cancel(); throw new LinkError(LINK_COPY.developer); }
    return response;
  }
  throw new LinkError(LINK_COPY.developer);
}
function developerMetadata(url: URL, response: Response, fallback: number): Metadata {
  const name = decodeURIComponent(url.pathname.split("/").at(-1)!).replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 180);
  const mime = /\.pdf$/i.test(name) ? "application/pdf" : /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
  const type = response.headers.get("content-type") ?? "", length = response.headers.get("content-length");
  if (!mimeOK(type, name) || length !== null && (!/^\d+$/.test(length) || !Number.isSafeInteger(Number(length)))) throw new LinkError(LINK_COPY.changed);
  const modified = Date.parse(response.headers.get("last-modified") ?? "");
  return { id: "developer-" + createHash("sha256").update(url.href).digest("hex"), name, mimeType: mime,
    ...(length !== null ? { size: length } : {}), modifiedTime: new Date(Number.isFinite(modified) ? modified : fallback).toISOString(),
    version: response.headers.get("etag") ?? response.headers.get("last-modified") ?? "" };
}
export async function listDeveloperLink(value: string, uid: string, key: string, signal: AbortSignal, io = ioDefault, now = Date.now()): Promise<LinkListing> {
  configured(key); const url = parseDeveloperLink(value); if (!url) throw new LinkError(LINK_COPY.developer);
  const response = await developerFetch(url, signal, io, "HEAD");
  let meta: Metadata;
  try { meta = developerMetadata(url, response, now); } finally { await response.body?.cancel(); }
  return { name: meta.name, files: [asFile({ meta, resourceKeys: "", url: url.href }, "", uid, key, now)], folders: [] };
}
async function listProjectPage(value: string, uid: string, key: string, signal: AbortSignal, io: GoogleIO, now = Date.now()): Promise<LinkListing> {
  configured(key);
  const page = await readPage(value, signal, io);
  const files = page.files.map(file => asFile({ resourceKeys: "", page: { url: value, name: file.name }, meta: {
    id: "page-" + createHash("sha256").update(value + ":" + file.name).digest("hex"), name: file.name, mimeType: file.mime,
    size: String(Buffer.byteLength(file.text)), modifiedTime: new Date(now).toISOString(), version: createHash("sha256").update(file.text).digest("hex"),
  } }, "", uid, key, now));
  // A catalogue's drawings start chosen (the user, 2026-10-16): the server
  // links each to the apartments the catalogue assigns it, as their own plan.
  // Listing them still fetches nothing until the office adds the files.
  const folder = "drawings-" + files[0].id;
  for (const drawing of page.drawings) {
    const url = parseDeveloperLink(drawing); if (!url) continue;
    const name = decodeURIComponent(url.pathname.split("/").at(-1)!);
    files.push(asFile({ resourceKeys: "", url: url.href, discovered: true, meta: { id: "developer-" + createHash("sha256").update(url.href).digest("hex"), name,
      mimeType: /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg", modifiedTime: new Date(now).toISOString() } }, folder, uid, key, now));
  }
  // A project page's own photos, so the main photo can be an exterior the
  // developer published (2026-10-16: NEXT Oriental went out with an interior
  // as its main photo because only interiors were attached). The first eight
  // start chosen; the model sees them and picks the main photo.
  const photos = await sizedPhotos(page.photos ?? [], signal, io), album = "photos-" + files[0].id;
  photos.forEach((photo, index) => files.push({ ...asFile({ resourceKeys: "", url: photo.url, photo: true, meta: { id: "photo-" + createHash("sha256").update(photo.url).digest("hex"), name: photo.name,
    mimeType: photo.mime, size: String(photo.size), modifiedTime: new Date(now).toISOString() } }, album, uid, key, now), ...(index >= 8 ? { selected: false } : {}) }));
  return { name: page.name, files, folders: [...(page.drawings.length ? [{ id: folder, name: "ბინების ნახაზები (დეველოპერის კატალოგიდან)", deeper: false }] : []),
    ...(photos.length ? [{ id: album, name: "პროექტის ფოტოები (გვერდიდან)", deeper: false }] : [])] };
}
/** Check each candidate's type and size before listing it. A failed check
 * drops that picture, never the page. Four at a time, within the page's
 * deadline; nothing is downloaded until the office adds the files. */
async function sizedPhotos(urls: string[], signal: AbortSignal, io: GoogleIO) {
  const types: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const checked: ({ url: string; name: string; mime: string; size: number } | null)[] = [];
  for (let i = 0; i < urls.length; i += 4) checked.push(...await Promise.all(urls.slice(i, i + 4).map(async (url, j) => {
    try {
      const response = await publicFetch(new URL(url), () => true, AbortSignal.any([signal, AbortSignal.timeout(10_000)]), io, "HEAD");
      await response.body?.cancel();
      const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "", length = response.headers.get("content-length") ?? "";
      if (!types[mime] || !/^\d+$/.test(length) || Number(length) < PHOTO_MIN_BYTES || Number(length) > PHOTO_BYTES) return null;
      const stem = decodeURIComponent(new URL(url).pathname.split("/").at(-1)!).replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N}_ -]/gu, "_").slice(0, 80) || "photo";
      return { url, name: `${String(i + j + 1).padStart(2, "0")}-${stem}.${types[mime]}`, mime, size: Number(length) };
    } catch { return null; }
  })));
  return checked.filter(photo => photo !== null).slice(0, 12);
}
function readPage(value: string, signal: AbortSignal, io: GoogleIO) {
  const catalogue = parseCatalogueLink(value);
  if (catalogue) return catalogue.kind === "alliance" ? readAlliancePage(value, signal, io) : readOktoPage(value, signal, io);
  return parseProjectPageLink(value) ? readProjectPage(value, signal, io) : readDeveloperPage(value, signal, io);
}
export async function listAttachmentLinks(values: string[], uid: string, key: string, signal: AbortSignal, io = ioDefault): Promise<LinkListing> {
  if (!values.length || values.length > 60 || values.some(v => typeof v !== "string" || v.length >= 2000)) throw new LinkError(LINK_COPY.total);
  const files = new Map<string, LinkFile>(), folders: LinkListing["folders"] = []; let name = "ბმულების ფაილები";
  for (const value of [...new Set(values)]) {
    const listing = await (parseGoogleLink(value) ? listGoogleLink(value, uid, key, signal, io) : parseDeveloperLink(value) ? listDeveloperLink(value, uid, key, signal, io) : parseCatalogueLink(value) || parseProjectPageLink(value) || parsePublicPageLink(value) ? listProjectPage(value, uid, key, signal, io) : listDeveloperLink(value, uid, key, signal, io));
    if (values.length === 1) name = listing.name;
    for (const file of listing.files) {
      const previous = files.get(file.id);
      files.set(file.id, { ...file, links: [...new Set([...(previous?.links ?? []), value])] });
    }
    for (const folder of listing.folders) if (!folders.some(f => f.id === folder.id)) folders.push(folder);
    if (files.size > 500 || folders.length > 500) throw new LinkError(LINK_COPY.folders);
  }
  const all = [...files.values()];
  // Over the link's limits, drop the pictures first: the price table and the
  // description matter more than pictures the office can add in a second link.
  if (selectionProblem(all.filter(f => f.selected))) for (const file of all) if (file.drawing || file.photo) file.selected = false;
  if (selectionProblem(all.filter(f => f.selected))) for (const file of all) file.selected = false;
  return { name, files: all, folders };
}
export function selectGoogleFiles(tokens: unknown, uid: string, key: string, now = Date.now()) {
  if (!Array.isArray(tokens) || !tokens.length || tokens.length > 60) throw new LinkError(LINK_COPY.total);
  const sources = tokens.map(token=>unseal(token,uid,key,"file",now).sources[0]);
  if (new Set(sources.map(s=>s.meta.id)).size !== sources.length) throw new LinkError(LINK_COPY.changed);
  const files = sources.map(s=>asFile(s,"",uid,key,now)), problem = selectionProblem(files);
  if (problem) throw new LinkError(problem);
  return { ticket:seal({uid,expires:now+600_000,kind:"selection",sources},key),files:files.map(f=>({id:f.id,name:f.name,size:f.size,modified:f.modified,mime:f.mime})) };
}
function signatureOK(bytes: Uint8Array, name: string) {
  const ascii = new TextDecoder().decode(bytes), starts = (...v:number[])=>v.every((n,i)=>bytes[i]===n);
  if (/\.pdf$/i.test(name)) return ascii.startsWith("%PDF-");
  if (/\.png$/i.test(name)) return starts(137,80,78,71,13,10,26,10);
  if (/\.jpe?g$/i.test(name)) return starts(255,216,255);
  if (/\.webp$/i.test(name)) return ascii.startsWith("RIFF") && ascii.slice(8,12)==="WEBP";
  if (/\.xlsx$/i.test(name)) return starts(80,75,3,4);
  if (/\.xls$/i.test(name)) return starts(208,207,17,224,161,177,26,225);
  if (/\.csv$/i.test(name)) { try { new TextDecoder("utf-8",{fatal:true}).decode(bytes,{stream:true}); return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(ascii) && !/^\s*(?:<!doctype|<html|<script)/i.test(ascii); } catch { return false; } }
  return false;
}
function mimeOK(type: string, name: string) {
  const expected = /\.pdf$/i.test(name) ? ["application/pdf"] : /\.xlsx$/i.test(name) ? [XLSX,"application/zip"] : /\.xls$/i.test(name) ? ["application/vnd.ms-excel"] : /\.csv$/i.test(name) ? ["text/csv","text/plain","application/csv","application/vnd.ms-excel"] : /\.png$/i.test(name) ? ["image/png"] : /\.webp$/i.test(name) ? ["image/webp"] : ["image/jpeg"];
  return [...expected,"application/octet-stream"].includes(type.toLowerCase().split(";")[0].trim());
}
export async function downloadGoogleFile(token: unknown, id: unknown, uid: string, key: string, signal: AbortSignal, io = ioDefault, now = Date.now()) {
  const ticket = unseal(token,uid,key,"selection",now), source = ticket.sources.find(s=>s.meta.id===id);
  if (!source) throw new LinkError(LINK_COPY.changed,403);
  if (source.page) {
    const page = await readPage(source.page.url, signal, io), file = page.files.find(file => file.name === source.page!.name);
    if (!file || createHash("sha256").update(file.text).digest("hex") !== source.meta.version) throw new LinkError(LINK_COPY.changed);
    return new Response(file.text, { headers: { "content-type": file.mime, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  }
  if (source.url && source.photo) {
    // Any public HTTPS host, as for the page itself: public DNS on every hop,
    // no credentials. The listed size, type and image signature must hold.
    const file = asFile(source, "", uid, key, now); if (file.disabled) throw new LinkError(file.disabled);
    return streamLinkOriginal(await publicFetch(new URL(source.url), () => true, signal, io), file, signal);
  }
  if (source.url) {
    const url = parseDeveloperLink(source.url); if (!url) throw new LinkError(LINK_COPY.developer);
    const response = await developerFetch(url, signal, io);
    try {
      const current = developerMetadata(url, response, Date.parse(source.meta.modifiedTime));
      if (current.mimeType !== source.meta.mimeType || !source.discovered && (current.size !== undefined && source.meta.size !== undefined && current.size !== source.meta.size || current.version !== source.meta.version || current.modifiedTime !== source.meta.modifiedTime)) throw new LinkError(LINK_COPY.changed);
    } catch (error) { await response.body?.cancel(); throw error; }
    const file = asFile(source, "", uid, key, now); if (file.disabled) { await response.body?.cancel(); throw new LinkError(file.disabled); }
    return streamLinkOriginal(response, file, signal);
  }
  const current = await metadata({id:source.meta.id,kind:"file"},key,source.resourceKeys,signal,io);
  if (current.modifiedTime !== source.meta.modifiedTime || current.size !== source.meta.size || current.version !== source.meta.version || current.mimeType !== source.meta.mimeType || current.name !== source.meta.name || current.capabilities?.canDownload === false) throw new LinkError(LINK_COPY.changed);
  const file = asFile(source,"",uid,key,now); if (file.disabled) throw new LinkError(file.disabled);
  const sheet = source.meta.mimeType === SHEET, url = apiURL(file.id);
  if (sheet) { url.pathname += "/export"; url.searchParams.set("mimeType",XLSX); } else { url.searchParams.set("alt","media"); url.searchParams.set("supportsAllDrives","true"); }
  try {
    const response = await googleFetch(url,key,source.resourceKeys,signal,io);
    return await streamLinkOriginal(response, file, signal, sheet);
  } catch (error) {
    if (!sheet || !(error instanceof LinkError) || error.message !== LINK_COPY.exportLarge) throw error;
    // Exactly one free fallback, only for Google's size refusal. It cannot
    // turn permission/quota/version failures into a new download attempt.
    try {
      const response = await publicSheetExport(file.id, source.resourceKeys, signal, io);
      return await streamLinkOriginal(response, file, signal, true, LINK_COPY.exportLarge);
    } catch { throw new LinkError(LINK_COPY.exportLarge); }
  }
}
async function streamLinkOriginal(response: Response, file: LinkFile, signal: AbortSignal, sheet = false, failureCopy: string = LINK_COPY.changed) {
  const cap = fileCap(file);
  const length = response.headers.get("content-length"), known = length === null ? null : Number(length);
  if (known !== null && (!/^\d+$/.test(length!) || !Number.isSafeInteger(known) || known > cap || file.size !== null && known !== file.size) || !mimeOK(response.headers.get("content-type")??"",file.name)) { await response.body?.cancel(); throw new LinkError(failureCopy); }
  const reader = response.body?.getReader(); if (!reader) throw new LinkError(failureCopy);
  // Inspect at most 512 bytes. Retain upstream chunks without copying an entire
  // original; backpressure/cancellation continue after the checked prefix.
  let buffered: Uint8Array[] = [], total = 0, head = new Uint8Array(512), headBytes = 0;
  try {
    while(headBytes < 512) {
      const {value,done}=await reader.read();if(done)break;total+=value.length;
      if(total>cap)throw new LinkError(failureCopy);
      buffered.push(value);const take=Math.min(value.length,512-headBytes);head.set(value.subarray(0,take),headBytes);headBytes+=take;
    }
    if (!headBytes || !signatureOK(head.subarray(0,headBytes),file.name)) throw new LinkError(failureCopy);
    head=new Uint8Array(0);
  } catch(error) { await reader.cancel().catch(()=>{}); throw error; }
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if(signal.aborted)throw new LinkError(failureCopy);
        if(buffered.length){controller.enqueue(buffered.shift()!);return;}
        const {value,done}=await reader.read();
        if(done){if(known!==null&&total!==known||file.size!==null&&total!==file.size)throw new LinkError(failureCopy);controller.close();return;}
        total+=value.length;if(total>cap)throw new LinkError(failureCopy);controller.enqueue(value);
      } catch { buffered=[];await reader.cancel().catch(()=>{});controller.error(new LinkError(failureCopy)); }
    },
    async cancel() { buffered=[];await reader.cancel().catch(()=>{}); },
  });
  return new Response(body,{headers:{"content-type":sheet?XLSX:response.headers.get("content-type")!,"cache-control":"no-store","x-content-type-options":"nosniff","x-file-size":String(file.size??known??0)}});
}
