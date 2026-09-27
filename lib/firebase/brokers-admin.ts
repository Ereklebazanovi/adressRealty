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
import { parseBroker, type Broker } from "../brokers";

/** The panel's side of the brokers, shaped like the tour packages'. */

function brokersRef() {
  return collection(getDb(), COLLECTIONS.brokers);
}

export function watchBrokers(
  onRows: (rows: Broker[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    brokersRef(),
    (snapshot) => {
      onRows(
        snapshot.docs
          .map((entry) => parseBroker(entry.id, entry.data()))
          .filter((entry): entry is Broker => entry !== null)
          .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
      );
    },
    onError,
  );
}

export const newBrokerId = newSelectionId;

export async function saveBroker(broker: Broker, uid: string) {
  await setDoc(doc(brokersRef(), broker.id), {
    name: broker.name,
    role: broker.role,
    photo: broker.photo,
    languages: broker.languages,
    allProjects: broker.allProjects,
    projects: broker.allProjects ? [] : broker.projects,
    order: broker.order,
    active: broker.active,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

export async function swapBrokerOrder(a: Broker, b: Broker, uid: string) {
  await Promise.all([
    updateDoc(doc(brokersRef(), a.id), { order: b.order, updatedAt: serverTimestamp(), updatedBy: uid }),
    updateDoc(doc(brokersRef(), b.id), { order: a.order, updatedAt: serverTimestamp(), updatedBy: uid }),
  ]);
}

export async function deleteBroker(id: string) {
  await deleteDoc(doc(brokersRef(), id));
}
