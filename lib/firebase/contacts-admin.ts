"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  hasIdentity,
  isContactSource,
  normalizeEmail,
  normalizePhone,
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
  const email = typeof data.email === "string" && data.email ? data.email : null;
  const phone = typeof data.phone === "string" && data.phone ? data.phone : null;
  // A document with neither is unreachable and would render as a blank row
  // with three buttons on it. Dropped here, the same way `parseProjectDoc`
  // drops a project it cannot display.
  if (!hasIdentity({ email, phone })) return null;

  return {
    id: snapshot.id,
    email,
    phone,
    name: typeof data.name === "string" && data.name ? data.name : null,
    locale:
      typeof data.locale === "string" && isLocale(data.locale)
        ? data.locale
        : null,
    source: isContactSource(data.source) ? data.source : "manual",
    note: typeof data.note === "string" && data.note ? data.note : null,
    leadId: typeof data.leadId === "string" && data.leadId ? data.leadId : null,
    consent: typeof data.consent === "boolean" ? data.consent : null,
    createdAt: iso(data.createdAt) ?? "",
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    lastSentAt: iso(data.lastSentAt),
    unsubscribedAt: iso(data.unsubscribedAt),
  };
}

/**
 * One contact, or `null` - for a screen opened from a contact row with
 * `?contact=`, such as a VIP link (2026-09-27), which needs the name and the
 * language to fill in and the phone to offer WhatsApp.
 */
export async function readContactOnce(id: string): Promise<ContactRecord | null> {
  const snapshot = await getDoc(doc(contactsRef(), id));
  return snapshot.exists()
    ? rowFrom(snapshot as QueryDocumentSnapshot<DocumentData>)
    : null;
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

/**
 * Fields shared by a create and an edit.
 *
 * `null` rather than `undefined` for an absent address or number: the
 * security rule checks both keys are present, and a `undefined` would be
 * dropped by the SDK and fail it.
 */
function fieldsOf(contact: ContactInput) {
  return {
    email: contact.email ? normalizeEmail(contact.email) : null,
    phone: contact.phone ? normalizePhone(contact.phone) : null,
    name: contact.name,
    locale: contact.locale,
    source: contact.source,
    note: contact.note,
    // Only a promoted lead has these fields. Omitting them for manual/imported
    // entries keeps those writes compatible with rules predating provenance.
    ...(contact.leadId ? { leadId: contact.leadId } : {}),
    ...(typeof contact.consent === "boolean" ? { consent: contact.consent } : {}),
  };
}

/**
 * Whether this person is already in the book, by either identity.
 *
 * Queries rather than document reads, because the id is random and both
 * identities are fields - see the note on the module. Each is one equality
 * clause, so neither needs a composite index, and `limit(1)` keeps each a
 * single-document read however long the book gets.
 *
 * Both are checked, not whichever was supplied first: somebody added from a
 * WhatsApp thread by number and then again from a form by address is one
 * person twice, and matching on one field alone is exactly how that happens.
 */
export async function contactExists(identity: {
  email?: string | null;
  phone?: string | null;
}): Promise<boolean> {
  const email = identity.email ? normalizeEmail(identity.email) : null;
  const phone = identity.phone ? normalizePhone(identity.phone) : null;

  const lookups = [
    email ? where("email", "==", email) : null,
    phone ? where("phone", "==", phone) : null,
  ].filter((clause) => clause !== null);

  for (const clause of lookups) {
    const snapshot = await getDocs(query(contactsRef(), clause, limit(1)));
    if (!snapshot.empty) return true;
  }
  return false;
}

/**
 * A VIP request may already be in the book from another broker or an earlier
 * enquiry. Resolve all three identities and refuse an ambiguous match rather
 * than attaching a personal access link to the wrong record.
 */
export async function findContactForLead(identity: {
  leadId: string;
  email?: string | null;
  phone?: string | null;
}): Promise<ContactRecord | null> {
  const email = identity.email ? normalizeEmail(identity.email) : null;
  const phone = identity.phone ? normalizePhone(identity.phone) : null;
  const clauses = [
    where("leadId", "==", identity.leadId),
    ...(email ? [where("email", "==", email)] : []),
    ...(phone ? [where("phone", "==", phone)] : []),
  ];
  const matches = new Map<string, ContactRecord>();
  for (const clause of clauses) {
    const snapshot = await getDocs(query(contactsRef(), clause, limit(2)));
    for (const document of snapshot.docs) {
      const contact = rowFrom(document);
      if (contact) matches.set(contact.id, contact);
    }
  }
  if (matches.size > 1) throw new Error("CONTACT_IDENTITY_CONFLICT");
  return matches.values().next().value ?? null;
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
 * Edit the descriptive fields, correct a phone number, or fill a gap.
 *
 * Changing an address is still refused: an unsubscribe token signs the
 * document id, so re-pointing the address would aim a live link in somebody's
 * inbox at a different person. A broker can correct a mistyped phone number;
 * that changes the WhatsApp link for this contact without changing its email.
 *
 * Adding one where there was none is a different act and is allowed, because
 * the alternative is worse. A contact entered from a WhatsApp thread has only
 * a number; when that person later gives an address, refusing the edit would
 * force a second document for the same human - and the book would then hold
 * two of them, each with half the story.
 *
 * `undefined` means "not supplied" and is stripped, so a caller that passes
 * only the descriptive fields cannot blank an identity by omission.
 */
export async function updateContact(
  id: string,
  fields: Pick<ContactInput, "name" | "locale" | "source" | "note"> & {
    /** Only accepted by the rules when the stored value is null. */
    email?: string | null;
    /** A corrected number must be nonempty and valid. */
    phone?: string | null;
  },
) {
  const patch: Record<string, unknown> = {
    name: fields.name,
    locale: fields.locale,
    source: fields.source,
    note: fields.note,
  };

  if (fields.email !== undefined && fields.email) {
    patch.email = normalizeEmail(fields.email);
  }
  if (fields.phone !== undefined && fields.phone) {
    patch.phone = normalizePhone(fields.phone);
  }

  await updateDoc(doc(contactsRef(), id), patch);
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
