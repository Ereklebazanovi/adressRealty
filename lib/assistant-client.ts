import type { AssistantConversation, AssistantEvent, PreparedSource } from "./assistant/types";
import { preparePackage, selectedParts, tableParts, packageFileKey } from "./ai-import-prepare";
import { LINK_COPY, PAGE_TEXT_BYTES } from "./assistant-links";

/** Local history is intentionally separate from the old package reader. An
 * interrupted session opens as reviewable work, never as a queued paid read.
 * No credential is persisted; the current broker supplies a fresh ID token. */
export function readingFilesExpired(messages: AssistantConversation["messages"], sources: AssistantConversation["sources"], now = Date.now()) {
  // Only file references need a live reading copy. Workbook/PDF text already
  // embedded in history survives cleanup; unrelated old files do not block it.
  // This is informational: runTurn replaces expired file references by a note.
  return messages.some(message => typeof message.content !== "string" && message.content.some(block => {
    if ((block.type !== "document" && block.type !== "image") || block.source.type !== "file") return false;
    const fileId = block.source.file_id, source = sources.find(source => source.fileId === fileId);
    return !source || source.createdAt <= now - 86_400_000;
  }));
}
/** Match the server's sealed history without bundling its Node/secret code.
 * A free preflight can then keep a matching cached prefix, or rebuild only
 * genuinely missing/stale history before the office's new words are shared. */
export async function messageHistoryHash(messages: AssistantConversation["messages"]) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(messages)));
  return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, "0")).join("");
}
let opening: Promise<IDBDatabase> | undefined;
const writes = new Map<string, Promise<void>>();
function database() {
  return opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("adress-assistant", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("conversations", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = undefined; reject(new Error("საუბრის შენარჩუნება ამ ბრაუზერში ვერ მოხერხდა. გვერდი არ დახუროთ.")); };
  });
}
export async function saveConversation(conversation: AssistantConversation) {
  const copy = structuredClone(conversation), previous = writes.get(conversation.id) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const db = await database();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("conversations", "readwrite"); tx.objectStore("conversations").put(copy);
      tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(new Error("საუბრის შენარჩუნება ვერ მოხერხდა. გვერდი არ დახუროთ."));
    });
  });
  writes.set(copy.id, next); try { await next; } finally { if (writes.get(copy.id) === next) writes.delete(copy.id); }
}
export async function readConversation(id: string, ownerUid: string): Promise<AssistantConversation | null> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("conversations", "readonly"), request = tx.objectStore("conversations").get(id);
    tx.oncomplete = () => resolve(request.result?.ownerUid === ownerUid && request.result?.version === 1 ? request.result : null);
    tx.onerror = () => reject(new Error("წინა საუბარი ვერ გაიხსნა."));
  });
}
export async function deleteConversation(id: string, ownerUid: string) {
  await writes.get(id)?.catch(() => {});
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("conversations", "readwrite"), store = tx.objectStore("conversations"), request = store.get(id);
    request.onsuccess = () => { if (request.result?.ownerUid === ownerUid) store.delete(id); };
    tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(new Error("ამ მოწყობილობაზე საუბარი ვერ წაიშალა."));
  });
}
export async function prepareDroppedFile(file: File, progress: (message: string) => void): Promise<{ part: PreparedSource; enabled: boolean }[]> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(packageFileKey(file)));
  const identity = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
  // Public page adapters return inert text, not HTML or another paid
  // format. Keep it on the same ordinary source/staging path as workbook text.
  if (/\.txt$/i.test(file.name)) {
    if (file.size > PAGE_TEXT_BYTES) throw new Error("გვერდის ტექსტი მეტისმეტად დიდია. საჭირო ნაწილი ცალკე დაამატეთ.");
    const data = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (!data.trim() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(data)) throw new Error("ტექსტი ვერ წავიკითხეთ. UTF-8 ასლი დაამატეთ.");
    return [{ part: { id: identity + "-text", name: file.name, origin: "drop", kind: "text", mediaType: "text/plain", data, page: 1, rows: 0 }, enabled: true }];
  }
  const pkg = await preparePackage([file], progress, new Set(), { [packageFileKey(file)]: { id: identity, name: file.name } }, { textPdf: true });
  // Every sheet can be selected. Hidden/example sheets start unchecked;
  // staging their text is free and does not send them to inference.
  const parts = pkg.workbooks.length ? pkg.workbooks.flatMap(w => w.sheets.flatMap((sheet, index) => tableParts({ ...w,
    choices: w.choices.map((choice, i) => ({ ...choice, enabled: i === index })) }).map(p => ({ ...p, id: `${identity}-sheet-${index}-${p.id.slice(-24)}`, name: `${p.name} · ${sheet.name}`.slice(0, 200), enabled: w.choices[index].enabled }))))
    : selectedParts(pkg).map(p => ({ ...p, enabled: true }));
  return parts.map(p => {
    // A drawing can have hundreds of dimension labels. Only the existing
    // table hint may turn a PDF/image row count into a larger output budget.
    let rows = p.tableLike ? p.expectedRows ?? p.rows : 0;
    if (p.kind === "text") {
      try { const data = JSON.parse(p.data); rows = data.sheets.reduce((n: number, s: { rows: unknown[] }) => n + Math.max(0, s.rows.length - 1), 0); } catch { /* Plain server text is also an input adapter. */ }
    }
    return { part: { id: p.id, name: p.name, origin: "drop", kind: p.kind, mediaType: p.mediaType, data: p.data, page: p.page, rows, ...(/\.pdf$/i.test(file.name) ? { pdfPage: true } : {}) }, enabled: p.enabled };
  });
}
export function unsupportedFile(file: Pick<File, "name" | "type">) {
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(file.name) || file.type.startsWith("video/")) return LINK_COPY.video;
  if (!/\.(pdf|xlsx|xls|csv|txt|png|jpe?g|webp)$/i.test(file.name)) return `${file.name}: აირჩიეთ PDF, Excel, CSV, ტექსტი ან სურათი.`;
  return null;
}
export async function readEvents(response: Response, receive: (event: AssistantEvent) => Promise<void>) {
  if (!response.ok || !response.body) throw new Error("წაკითხვა ვერ დაიწყო. ხარჯი და პროექტი გადაამოწმეთ.");
  const reader = response.body.getReader(), decoder = new TextDecoder(); let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      let newline;
      while ((newline = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, newline); pending = pending.slice(newline + 1);
        if (line.trim()) await receive(JSON.parse(line));
      }
      if (done) break;
    }
    if (pending.trim()) await receive(JSON.parse(pending));
  } finally { reader.releaseLock(); }
}
