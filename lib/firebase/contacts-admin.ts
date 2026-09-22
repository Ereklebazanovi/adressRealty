"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { isLocale } from "../i18n";
import {
  isContactSource,
  normalizeEmail,
  type ContactInput,
  type ContactRecord,
} from "../contacts";

/**
 * The contact book, from the panel.
 *
 * Reads and writes as the signed-in broker through the client SDK, like the
 * projects editor and unlike `/api/offers` — the security rules are what
 * authorise every line of this, and a leaked panel URL still gets nothing.
 *
 * The document id is a random Firestore id rather than the address. An
 * unsubscribe link carries the id, so an id that spelled out somebody's
 * email would put it in a URL, in a log, and in whatever proxy sits between
 * the reader and the site.
 */

const contactsRef = () => collection(getDb(), COLLECTIONS.contacts);

/** Firestore's `Timestamp` once it is safe to hand to React. */
function iso(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function rowFrom(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): ContactRecord | null {
  const data = snapshot.data();
  const email = typeof data.email === "string" ? data.email : "";
  if (!email) return null;

  return {
    id: snapshot.id,
    email,
    name: typeof data.name === "string" && data.name ? data.name : null,
    locale:
      typeof data.locale === "string" && isLocale(data.locale)
        ? data.locale
        : null,
    source: isContactSource(data.source) ? data.source : "manual",
    note: typeof data.note === "string" && data.note ? data.note : null,
    createdAt: iso(data.createdAt) ?? "",
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    lastSentAt: iso(data.lastSentAt),
    unsubscribedAt: iso(data.unsubscribedAt),
  };
}

/**
 * Subscribe to the whole book, newest first.
 *
 * Live rather than fetched, for the same reason the leads table is: two
 * brokers work this screen at once, and a contact added on one desk should
 * appear on the other without anyone reloading. At the volume an agency
 * builds by hand this is a few hundred documents at most.
 */
export function watchContacts(
  onRows: (rows: ContactRecord[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    query(contactsRef(), orderBy("createdAt", "desc")),
    (snapshot) => {
      const rows: ContactRecord[] = [];
      for (const document of snapshot.docs) {
        const row = rowFrom(document);
        if (row) rows.push(row);
      }
      onRows(rows);
    },
    onError,
  );
}

/** Fields shared by a create and an edit. `undefined` is never written. */
function fieldsOf(contact: ContactInput) {
  return {
    email: normalizeEmail(contact.email),
    name: contact.name,
    locale: contact.locale,
    source: contact.source,
    note: contact.note,
  };
}

/**
 * Whether this address is already in the book.
 *
 * A query rather than a document read, because the id is random and the
 * address is a field - see the note on the module. One equality clause needs
 * no composite index, and `limit(1)` keeps it a single-document read however
 * long the book gets.
 */
export async function contactExists(email: string): Promise<boolean> {
  const snapshot = await getDocs(
    query(contactsRef(), where("email", "==", normalizeEmail(email)), limit(1)),
  );
  return !snapshot.empty;
}

export async function addContact(contact: ContactInput, uid: string) {
  const reference = doc(contactsRef());
  await setDoc(reference, {
    ...fieldsOf(contact),
    createdBy: uid,
    createdAt: serverTimestamp(),
    lastSentAt: null,
    unsubscribedAt: null,
  });
  return reference.id;
}

/**
 * Write a pasted list in one commit.
 *
 * Chunked at 400 because a Firestore batch takes 500 writes and the margin
 * costs nothing. All-or-nothing per chunk: a paste that half-succeeded would
 * leave the broker guessing which half, and a re-paste is free — duplicates
 * are filtered before this is ever called.
 */
export async function addContacts(
  contacts: readonly ContactInput[],
  uid: string,
): Promise<number> {
  const CHUNK = 400;
  let written = 0;

  for (let start = 0; start < contacts.length; start += CHUNK) {
    const batch = writeBatch(getDb());
    for (const contact of contacts.slice(start, start + CHUNK)) {
      batch.set(doc(contactsRef()), {
        ...fieldsOf(contact),
        createdBy: uid,
        createdAt: serverTimestamp(),
        lastSentAt: null,
        unsubscribedAt: null,
      });
      written += 1;
    }
    await batch.commit();
  }

  return written;
}

/**
 * Edit the descriptive fields.
 *
 * Never the address: changing it would silently re-point an unsubscribe token
 * at a different person, and "this is a different contact" is what the add
 * button is for.
 */
export async function updateContact(
  id: string,
  fields: Pick<ContactInput, "name" | "locale" | "source" | "note">,
) {
  await updateDoc(doc(contactsRef(), id), {
    name: fields.name,
    locale: fields.locale,
    source: fields.source,
    note: fields.note,
  });
}

export async function deleteContact(id: string) {
  await deleteDoc(doc(contactsRef(), id));
}

/**
 * Mark someone as having left, from the panel.
 *
 * The recipient's own link does this through `/api/unsubscribe`; this is for
 * the broker who is told over WhatsApp rather than by clicking. There is no
 * matching "resubscribe": a person who asked to stop can ask to start again,
 * and that is a new contact with a new consent behind it.
 */
export async function unsubscribeContact(id: string) {
  await updateDoc(doc(contactsRef(), id), {
    unsubscribedAt: serverTimestamp(),
  });
}
