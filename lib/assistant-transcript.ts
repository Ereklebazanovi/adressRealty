/** Only office-visible words and filenames cross this boundary. SDK history,
 * source text and binaries remain in the owner's existing storage. Small
 * deterministic chunks keep even a long transcript below Firestore's limit. */
export type OfficeMessage = { role: "user" | "assistant"; text: string; files?: string[] };
export type TranscriptChunk = { index: number; role: "user" | "assistant"; text: string; files: string };
export type OfficeConversationRow = { id: string; ownerUid: string; ownerName: string; name: string;
  updateTime: string; spent: number; reserved: number; published: boolean; closed: boolean; hasTranscript: boolean };
export type OfficeConversation = { row: OfficeConversationRow; transcript: OfficeMessage[]; next?: number };
export function transcriptChunks(messages: OfficeMessage[]): TranscriptChunk[] {
  const chunks: TranscriptChunk[] = [];
  for (const message of messages) {
    const words = Array.from(message.text), files = (message.files ?? []).map(n => n.slice(0, 200)).join("\n");
    if (files.length > 12000) throw new Error("ერთ შეტყობინებაში მეტისმეტად ბევრი ფაილია.");
    for (let offset = 0; offset < Math.max(1, words.length); offset += 6000) {
      chunks.push({ index: chunks.length, role: message.role, text: words.slice(offset, offset + 6000).join(""), files: offset === 0 ? files : "" });
    }
  }
  return chunks;
}
export function chunkId(index: number) { return String(index).padStart(8, "0"); }
