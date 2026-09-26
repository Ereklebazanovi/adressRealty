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
import { parseTourPackage, type TourPackage } from "../tour-packages";

/**
 * The panel's side of the tour packages: every package, active or not, live;
 * save, reorder, delete. Written whole on save, like a project, so the stored
 * document is exactly what the form showed.
 */

function packagesRef() {
  return collection(getDb(), COLLECTIONS.tourPackages);
}

export function watchTourPackages(
  onRows: (rows: TourPackage[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    packagesRef(),
    (snapshot) => {
      const rows = snapshot.docs
        .map((entry) => parseTourPackage(entry.id, entry.data()))
        .filter((entry): entry is TourPackage => entry !== null)
        // Sorted here rather than with orderBy, which would drop any document
        // written without an `order` - the reason `readProjects` does the same.
        .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onRows(rows);
    },
    onError,
  );
}

/** A new id for a package that has not been saved yet. */
export const newTourPackageId = newSelectionId;

export async function saveTourPackage(entry: TourPackage, uid: string) {
  await setDoc(doc(packagesRef(), entry.id), {
    name: entry.name,
    summary: entry.summary,
    includes: entry.includes,
    days: entry.days,
    priceUsd: entry.priceUsd,
    order: entry.order,
    active: entry.active,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

/** Swap two packages' places. Two writes; the list re-sorts from the snapshot. */
export async function swapTourPackageOrder(a: TourPackage, b: TourPackage, uid: string) {
  await Promise.all([
    updateDoc(doc(packagesRef(), a.id), { order: b.order, updatedAt: serverTimestamp(), updatedBy: uid }),
    updateDoc(doc(packagesRef(), b.id), { order: a.order, updatedAt: serverTimestamp(), updatedBy: uid }),
  ]);
}

export async function deleteTourPackage(id: string) {
  await deleteDoc(doc(packagesRef(), id));
}
