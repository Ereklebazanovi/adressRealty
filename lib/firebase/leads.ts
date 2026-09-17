import {
  addDoc,
  collection,
  serverTimestamp,
  type FieldValue,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import type { LeadInput, LeadRecord } from "../leads";

/** The document as written: a real Firestore timestamp, not an ISO string. */
type StoredLead = Omit<LeadRecord, "createdAt"> & { createdAt: FieldValue };

/**
 * Firestore will happily wait forever on a cold connection. The visitor is
 * mid-navigation to WhatsApp, so the endpoint answers within this window come
 * what may and the write either landed or is logged as lost.
 */
const WRITE_TIMEOUT_MS = 8_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Firestore write timed out after ${ms}ms`)),
      ms,
    );
  });
  // Clearing it matters on a serverless runtime: a pending timer would hold
  // the invocation open for the full window after the write already resolved.
  return Promise.race([promise, expiry]).finally(() => clearTimeout(timer));
}

/**
 * Append one lead. Returns the new document id.
 *
 * `status` and `createdAt` are set here rather than taken from the request, so
 * a crafted body cannot backdate a lead or drop one straight into `won`.
 */
export async function saveLead(
  lead: LeadInput,
  context: LeadRecord["context"],
): Promise<string> {
  const doc: StoredLead = {
    ...lead,
    status: "new",
    context,
    createdAt: serverTimestamp(),
  };

  const ref = await withTimeout(
    addDoc(collection(getDb(), COLLECTIONS.leads), doc),
    WRITE_TIMEOUT_MS,
  );

  return ref.id;
}
