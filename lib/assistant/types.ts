import type { MessageParam, Message, Usage } from "@anthropic-ai/sdk/resources/messages";
import type { StoredDraft } from "../firebase/project-drafts";
import type { PictureCut, PictureCheck } from "../assistant-cuts";
import type { CutUpload } from "./cut-assets";

/** Transport types only. The browser never imports the SDK implementation,
 * credentials or ledger. A source adapter ends at PreparedSource, so stage 2b
 * can fetch selected Drive/page evidence without teaching the brain URLs. */
export type PreparedSource = {
  id: string; name: string; origin: "drop" | "server";
  kind: "text" | "pdf" | "image"; mediaType: "text/plain" | "application/pdf" | "image/jpeg";
  data: string; page: number; rows: number; photoUrl?: string;
  pdfPage?: boolean;
};
export type CatalogueDrawing = { link: string; drawing: string; image: string; linked: boolean };
export type StagedSource =Omit<PreparedSource, "data"> & { partId: string; fileId: string | null; text?: string; hash: string; createdAt: number };
export type AssistantLedger = {
  ceiling: number; spent: number; reserved: number; calls: number; closed: boolean; published?: boolean;
  historyHash: string; cacheTokens: number; cacheAt: number; cacheHash: string; cacheMessages: number;
  pending: string; pendingAt: number; seal: string;
};
export type AssistantConversation = {
  version: 1; id: string; ownerUid: string; messages: MessageParam[];
  sources: StagedSource[]; originals: File[]; receipts: { id: string; usage: Usage | null; cost: number; unknown: boolean }[];
  transcript: { role: "user" | "assistant"; text: string; files?: string[] }[]; pendingResponse?: Message;
  preparedKeys?: string[];
  sourceFiles?: Record<string, string>;
  /** Original-key to pasted link: browser provenance only, never staged/model-bound. */
  sourceLinks?: Record<string, string>;
  cuts?: PictureCut[];
  checks?: PictureCheck[];
  /** Uploaded catalogue drawings, linked by the server once apartments exist. */
  catalogueDrawings?: CatalogueDrawing[];
  badPictures?: Record<string, string>;
  localCuts?: Record<string, { file: File; upload?: CutUpload }>;
  retentionNotified?: boolean;
  officeShared?: boolean;
  pictureNoticeTurns?: string[];
  stored: StoredDraft; ledger: AssistantLedger; interrupted: boolean;
};
export type AssistantEvent =
  | { type: "progress"; message: string }
  | { type: "work"; id: string; label: string; status: "working" | "done" }
  | { type: "message"; message: Message }
  | { type: "checkpoint"; messages: MessageParam[]; stored: StoredDraft; ledger: AssistantLedger; usage: Usage; cost: number; continue: boolean; reply: string; cuts?: PictureCut[] }
  | { type: "error"; message: string; ledger?: AssistantLedger; code?: "ceiling" | "history" };
