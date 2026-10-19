import {
  collection,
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
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import type { Locale } from "../i18n";
import { newVipAccessId, parseVipAccess, type VipAccessDoc } from "../vip";

/**
 * The panel's side of the VIP links: create, watch, revoke. There is no edit:
 * a link carries only a greeting and a language, and a wrong one is revoked
 * and made again, which is two clicks and leaves no doubt about which URL
 * works.
 */

const LIST_LIMIT = 200;

function linksRef() {
  return collection(getDb(), COLLECTIONS.vipAccess);
}

export type NewVipAccess = {
  locale: Locale;
  recipientName: string;
  contactId: string | null;
  managerId: string | null;
};

export async function createVipAccess(input: NewVipAccess, uid: string): Promise<string> {
  const id = newVipAccessId();
  await setDoc(doc(linksRef(), id), {
    locale: input.locale,
    recipientName: input.recipientName,
    contactId: input.contactId,
    // Only when chosen: a link without one is exactly what it was before.
    ...(input.managerId ? { managerId: input.managerId } : {}),
    createdBy: uid,
    createdAt: serverTimestamp(),
    revokedAt: null,
    viewCount: 0,
    firstViewedAt: null,
    lastViewedAt: null,
  });
  return id;
}

/** The focused request flow cannot use the newest-200 list to decide if this person already has access. */
export async function readActiveVipAccessForContact(contactId: string): Promise<VipAccessDoc[]> {
  const snapshot = await getDocs(query(linksRef(), where("contactId", "==", contactId)));
  return snapshot.docs
    .map((entry) => parseVipAccess(entry.id, entry.data()))
    .filter((row): row is VipAccessDoc => Boolean(row && !row.revokedAt));
}

/** Every link a contact has had, revoked ones too, for the client page. */
export function watchVipAccessForContact(contactId: string, onRows: (rows: VipAccessDoc[]) => void, onError: (error: Error) => void) {
  return onSnapshot(query(linksRef(), where("contactId", "==", contactId)), (snapshot) => {
    onRows(snapshot.docs.map((entry) => parseVipAccess(entry.id, entry.data({ serverTimestamps: "estimate" })))
      .filter((row): row is VipAccessDoc => row !== null)
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")));
  }, onError);
}

export function watchVipAccess(
  onRows: (rows: VipAccessDoc[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    query(linksRef(), orderBy("createdAt", "desc"), limit(LIST_LIMIT)),
    (snapshot) => {
      const rows: VipAccessDoc[] = [];
      for (const entry of snapshot.docs) {
        // "estimate", so a link made this second lists with a time.
        const row = parseVipAccess(entry.id, entry.data({ serverTimestamps: "estimate" }));
        if (row) rows.push(row);
      }
      onRows(rows);
    },
    onError,
  );
}

/** Choose, change or clear a member's personal manager on a live link. */
export async function setVipManager(id: string, managerId: string | null) {
  await updateDoc(doc(linksRef(), id), { managerId });
}

export async function revokeVipAccess(id: string) {
  await updateDoc(doc(linksRef(), id), { revokedAt: serverTimestamp() });
}
