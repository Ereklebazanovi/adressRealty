import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { type PageId } from "../pages";
import { PDF_TYPE, type FileId, type StoredFileMeta } from "../files";

/**
 * The panel's side of `pages/*` and `files/*`, through the web SDK as the
 * signed-in broker - so the rules decide, and a non-admin gets
 * PERMISSION_DENIED rather than a silent no-op.
 */

export type PageRecord<T> = {
  content: T;
  /** Null before the first save: the form is showing the repo's copy. */
  updatedAt: Date | null;
};

export async function readPageOnce<T>(
  id: PageId,
  parse: (data: unknown) => T,
): Promise<PageRecord<T>> {
  const snapshot = await getDoc(doc(getDb(), COLLECTIONS.pages, id));
  const data = snapshot.exists() ? snapshot.data() : {};
  return {
    // Filled from the defaults wherever the document is silent, so the first
    // save writes exactly what the site was already showing.
    content: parse(data),
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
  };
}

/**
 * The whole page, every time. A partial update would leave a list half from
 * the stored version and half from the form; writing the complete object is
 * what the form shows and what the site will then serve.
 */
export async function savePage<T extends object>(id: PageId, content: T, uid: string) {
  await setDoc(doc(getDb(), COLLECTIONS.pages, id), {
    ...content,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

/** Back to the repo's copy: an absent document *is* the default page. */
export async function resetPage(id: PageId) {
  await deleteDoc(doc(getDb(), COLLECTIONS.pages, id));
}

/* --------------------------------- files --------------------------------- */

export async function readFileMetaOnce(id: FileId): Promise<StoredFileMeta | null> {
  const snapshot = await getDoc(doc(getDb(), COLLECTIONS.files, id));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  const size = typeof data.size === "number" ? data.size : 0;
  if (size <= 0) return null;
  return {
    name: typeof data.name === "string" ? data.name : "",
    size,
    updatedAt:
      data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : null,
  };
}

/** Base64 without a spread over a 700 KB array, which overflows the call stack. */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** Checked by `pdfProblem` before this is called; the rules check the size again. */
export async function uploadPdf(
  id: FileId,
  file: { name: string; bytes: Uint8Array },
  uid: string,
) {
  await setDoc(doc(getDb(), COLLECTIONS.files, id), {
    name: file.name.slice(0, 200),
    contentType: PDF_TYPE,
    data: toBase64(file.bytes),
    size: file.bytes.length,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

export async function deleteFile(id: FileId) {
  await deleteDoc(doc(getDb(), COLLECTIONS.files, id));
}
