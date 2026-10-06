import "server-only";
import { toFile } from "@anthropic-ai/sdk";
import type { ContentBlockParam } from "@anthropic-ai/sdk/resources/messages";
import type { PreparedSource, StagedSource } from "./types";
import { hash } from "./budget";
import { sdkClient } from "./model";
import { publicPhotosAreOpen, vipPhotosAreProtected } from "../cloudinary";
import { cloudinaryImage } from "../project-draft";

/** All source adapters stage evidence here, without URL-fetching privileges in
 * the brain. Cleanup consults owner-scoped manifests, never the workspace-wide
 * Files list (which also contains other brokers' and the old import's files). */
export interface FileService {
  upload(data: Uint8Array, name: string, mediaType: string): Promise<string>;
  delete(id: string): Promise<void>;
}
export interface FileStore {
  ownSources(id: string): Promise<StagedSource[]>;
  sources(): Promise<StagedSource[]>;
  saveSource(source: StagedSource & { conversationId: string }): Promise<void>;
  removeSource(id: string): Promise<void>;
}
export function sdkFiles(client = sdkClient()): FileService {
  return {
    upload: async (data, name, mediaType) => (await client.beta.files.upload({ file: await toFile(data, name, { type: mediaType }), expires_in_seconds: 86_400 })).id,
    delete: async id => { try { await client.beta.files.delete(id); } catch (error) { if ((error as { status?: number }).status !== 404) throw error; } },
  };
}
export function parseSource(value: unknown): PreparedSource {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("ფაილის ნაწილი არასწორია.");
  const p = value as PreparedSource;
  if (Object.keys(p).some(k => !["id", "name", "origin", "kind", "mediaType", "data", "page", "rows", "photoUrl", "pdfPage"].includes(k))
    || !/^[A-Za-z0-9_-]{1,100}$/.test(p.id) || typeof p.name !== "string" || !p.name.trim() || p.name.length > 200
    || !["drop", "server"].includes(p.origin) || typeof p.data !== "string" || !p.data.length || (p.pdfPage !== undefined && (typeof p.pdfPage !== "boolean" || p.pdfPage && p.page < 1))
    || !Number.isInteger(p.page) || p.page < 0 || p.page > 100 || !Number.isInteger(p.rows) || p.rows < 0 || p.rows > 3000
    || !["text", "pdf", "image"].includes(p.kind) || ({ text: "text/plain", pdf: "application/pdf", image: "image/jpeg" })[p.kind] !== p.mediaType
    || Buffer.byteLength(JSON.stringify(p), "utf8") > 3_980_000 || (p.kind === "text" && p.data.length > 180_000)
    || (p.kind !== "text" && (!/^[A-Za-z0-9+/]+={0,2}$/.test(p.data) || Buffer.from(p.data, "base64").length > 2_600_000))) throw new Error(`${typeof p.name === "string" ? p.name : "ფაილი"}: ეს ნაწილი ვერ წავიკითხეთ. აირჩიეთ PDF, ცხრილი ან სურათი.`);
  return p;
}
export async function stageSource(store: FileStore, service: FileService, conversationId: string, prepared: PreparedSource, visibility: "public" | "vip", now = Date.now()) {
  const p = parseSource(prepared);
  const photo = { image: p.photoUrl ?? "", gallery: [], plans: [] };
  if (p.photoUrl && (p.kind !== "image" || !cloudinaryImage(p.photoUrl) || !(visibility === "vip" ? vipPhotosAreProtected(photo) : publicPhotosAreOpen(photo)))) throw new Error("ფოტოს წვდომა პროექტის ტიპს არ შეესაბამება.");
  const digest = hash({ name: p.name, kind: p.kind, data: p.data, page: p.page, photoUrl: p.photoUrl ?? "", pdfPage: p.pdfPage ?? false });
  const id = hash({ conversationId, part: p.id, digest });
  const previous = (await store.ownSources(conversationId)).find(s => s.partId === p.id);
  if (previous && previous.hash === digest && previous.createdAt > now - 86_400_000) return previous;
  if (previous) { if (previous.fileId) await service.delete(previous.fileId); await store.removeSource(previous.id); }
  const fileId = p.kind === "text" ? null : await service.upload(Buffer.from(p.data, "base64"), `${id}.${p.kind === "pdf" ? "pdf" : "jpg"}`, p.mediaType);
  const { data, ...metadata } = p;
  const source: StagedSource = { ...metadata, id, partId: p.id, hash: digest, fileId, createdAt: now, ...(p.kind === "text" ? { text: data } : {}) };
  try { await store.saveSource({ ...source, conversationId }); }
  catch (error) { if (fileId) await service.delete(fileId).catch(() => {}); throw error; }
  return source;
}
export function sourceBlocks(sources: StagedSource[]): ContentBlockParam[] {
  return sources.flatMap(source => {
    const label: ContentBlockParam = { type: "text", text: `Source ${source.name}, original page ${source.page}, table rows ${source.rows}.${source.photoUrl ? ` Uploaded photo/drawing URL: ${source.photoUrl}` : ""}${source.kind !== "text" && (source.kind === "pdf" || source.pdfPage) ? ` Visual PDF page source_id: ${source.id}. Cut coordinates use top-left fractions of its displayed, rotated page.` : ""}` };
    if (source.kind === "text") return [label, { type: "text", text: source.text! }];
    if (!source.fileId) throw new Error("ფაილი თავიდან უნდა მოამზადოთ.");
    return [label, source.kind === "pdf" ? { type: "document", source: { type: "file", file_id: source.fileId } } : { type: "image", source: { type: "file", file_id: source.fileId } }];
  });
}
export async function cleanupFiles(store: FileStore, service: FileService, input: { conversationId?: string; olderThan?: number; sourceId?: string }) {
  const sources = input.conversationId ? await store.ownSources(input.conversationId) : await store.sources();
  const removed: string[] = [], failed: string[] = [];
  for (const source of sources.filter(s => (input.olderThan === undefined || s.createdAt < input.olderThan) && (!input.sourceId || input.sourceId === s.id))) {
    try { if (source.fileId) await service.delete(source.fileId); await store.removeSource(source.id); removed.push(source.id); }
    catch { failed.push(source.id); } // Retain failed manifests for the next visit; never report cleanup as complete.
  }
  return { removed, failed };
}
