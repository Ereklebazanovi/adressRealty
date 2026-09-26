/**
 * Files the office uploads for visitors: today one, the bank-details PDF a
 * VIP member or a tour guest pays by.
 *
 * ## Why inside a Firestore document
 *
 * The project has no Storage bucket, and creating one now needs Firebase's
 * paid plan. Cloudinary, which holds the photographs, blocks PDF delivery on
 * its free plan unless a console setting is changed. A bank-details sheet is
 * one or two pages and a few dozen kilobytes, so it fits comfortably in a
 * document as base64, and `/api/files/[id]` serves it back as a PDF. The cap
 * below keeps the document under Firestore's 1 MiB limit with room to spare.
 *
 * The file is public on purpose: bank details are printed so that people can
 * pay. The rules allow anyone to read and only the panel to write.
 */

/** The files there are. A closed set: the route serves nothing else. */
export const FILE_IDS = ["bank-details"] as const;
export type FileId = (typeof FILE_IDS)[number];

export function isFileId(value: string): value is FileId {
  return (FILE_IDS as readonly string[]).includes(value);
}

/**
 * 700 KB of PDF is about 933 KB of base64 - under Firestore's 1 MiB document
 * limit with the metadata fields beside it. A real bank-details PDF is a
 * fraction of this; the cap exists to give a broker who picks a scanned
 * 20-page statement a clear message instead of a failed write.
 */
export const MAX_FILE_BYTES = 700 * 1024;

export const PDF_TYPE = "application/pdf";

/** What a stored file carries besides its bytes. */
export type StoredFileMeta = {
  name: string;
  size: number;
  updatedAt: string | null;
};

/**
 * Why an upload is refused, or `null` when it may go ahead.
 *
 * The magic number, not only the browser's claimed type: a file renamed to
 * `.pdf` reports `application/pdf` without being one, and the visitor who
 * downloads it would get something their reader cannot open.
 */
export function pdfProblem(bytes: Uint8Array): "empty" | "tooLarge" | "notPdf" | null {
  if (bytes.length === 0) return "empty";
  if (bytes.length > MAX_FILE_BYTES) return "tooLarge";
  const header = String.fromCharCode(...bytes.slice(0, 5));
  return header === "%PDF-" ? null : "notPdf";
}

/** The name a visitor's browser saves the file as, per file. */
export const DOWNLOAD_NAMES: Record<FileId, string> = {
  "bank-details": "Address-Realty-bank-details.pdf",
};
