import { Timestamp, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { parseAvailability, type AvailabilityUnit } from "../availability";

/**
 * The panel's side of `availability/{slug}`, through the web SDK as the
 * signed-in broker, so the rules decide.
 */

export type StoredBoard = {
  units: AvailabilityUnit[];
  fileName: string;
  updatedAt: Date | null;
};

export async function readBoardOnce(slug: string): Promise<StoredBoard | null> {
  const snapshot = await getDoc(doc(getDb(), COLLECTIONS.availability, slug));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  const board = parseAvailability({ units: data.units });
  if (!board) return null;
  return {
    units: board.units,
    fileName: typeof data.fileName === "string" ? data.fileName : "",
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
  };
}

/** The whole board, replacing the last one: an upload is the new truth. */
export async function saveBoard(
  slug: string,
  units: AvailabilityUnit[],
  fileName: string,
  uid: string,
) {
  await setDoc(doc(getDb(), COLLECTIONS.availability, slug), {
    units,
    fileName: fileName.slice(0, 200),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

/** No board: the project page goes back to how it was without one. */
export async function deleteBoard(slug: string) {
  await deleteDoc(doc(getDb(), COLLECTIONS.availability, slug));
}
