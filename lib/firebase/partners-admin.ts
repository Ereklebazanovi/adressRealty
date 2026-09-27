import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { newSelectionId } from "../selections";
import { parsePartner, type Partner } from "../partners";

/** The panel's side of the partners, shaped like the brokers'. */

function partnersRef() {
  return collection(getDb(), COLLECTIONS.partners);
}

export function watchPartners(
  onRows: (rows: Partner[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    partnersRef(),
    (snapshot) => {
      onRows(
        snapshot.docs
          .map((entry) => parsePartner(entry.id, entry.data()))
          .filter((entry): entry is Partner => entry !== null)
          .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
      );
    },
    onError,
  );
}

export const newPartnerId = newSelectionId;

export async function savePartner(partner: Partner, uid: string) {
  await setDoc(doc(partnersRef(), partner.id), {
    name: partner.name,
    logo: partner.logo,
    url: partner.url,
    type: partner.type,
    order: partner.order,
    active: partner.active,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

export async function swapPartnerOrder(a: Partner, b: Partner, uid: string) {
  await Promise.all([
    updateDoc(doc(partnersRef(), a.id), { order: b.order, updatedAt: serverTimestamp(), updatedBy: uid }),
    updateDoc(doc(partnersRef(), b.id), { order: a.order, updatedAt: serverTimestamp(), updatedBy: uid }),
  ]);
}

export async function deletePartner(id: string) {
  await deleteDoc(doc(partnersRef(), id));
}
