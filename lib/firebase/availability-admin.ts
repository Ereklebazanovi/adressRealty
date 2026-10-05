import { Timestamp, deleteDoc, doc, getDoc, runTransaction, serverTimestamp } from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { parseAvailability, replaceAvailabilityUnit, sameUnits, type AvailabilityUnit } from "../availability";
import { validateProposedBoard } from "../availability-import";
import { boardSaveFields } from "../project-save";

/**
 * The panel's side of `availability/{slug}`, through the web SDK as the
 * signed-in broker, so the rules decide.
 */

export type StoredBoard = {
  units: AvailabilityUnit[];
  fileName: string;
  updatedAt: Date | null;
};

export class BoardConflictError extends Error {
  constructor() {
    super("The availability board changed after it was loaded.");
  }
}

export async function readBoardOnce(slug: string): Promise<StoredBoard | null> {
  const snapshot = await getDoc(doc(getDb(), COLLECTIONS.availability, slug));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  const board = parseAvailability({ units: data.units });
  if (!board || !Array.isArray(data.units) || board.units.length !== data.units.length || !validateProposedBoard(board.units) || !sameUnits(board.units,data.units)) {
    throw new Error("Stored availability needs review.");
  }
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
  expected: StoredBoard | null,
): Promise<StoredBoard> {
  if (!validateProposedBoard(units)) throw new Error("Invalid availability board.");
  const reference = doc(getDb(), COLLECTIONS.availability, slug);
  await runTransaction(getDb(), async (transaction) => {
    const snapshot = await transaction.get(reference);
    const actualTime = snapshot.data()?.updatedAt;
    const actualRows = snapshot.data()?.units;
    if (snapshot.exists() && (!Array.isArray(actualRows) || parseAvailability({ units: actualRows })?.units.length !== actualRows.length)) {
      throw new BoardConflictError();
    }
    const loadedTime = expected?.updatedAt?.getTime() ?? null;
    const currentTime = actualTime instanceof Timestamp ? actualTime.toMillis() : null;
    if (snapshot.exists() !== Boolean(expected) || currentTime !== loadedTime ||
      (expected && !sameUnits(parseAvailability({ units: snapshot.data()?.units })?.units ?? [], expected.units))) {
      throw new BoardConflictError();
    }
    transaction.set(reference, { ...boardSaveFields(units, fileName, uid), updatedAt: serverTimestamp() });
  });
  const board = await readBoardOnce(slug);
  if (!board) throw new Error("Saved availability board could not be read.");
  return board;
}

/** Save one apartment against the newest board, preserving colleagues' other edits. */
export async function saveUnit(
  slug: string,
  original: AvailabilityUnit,
  candidate: AvailabilityUnit,
  uid: string,
): Promise<StoredBoard> {
  const reference = doc(getDb(), COLLECTIONS.availability, slug);
  await runTransaction(getDb(), async (transaction) => {
    const snapshot = await transaction.get(reference);
    const data = snapshot.data();
    if (!data || !Array.isArray(data.units)) throw new BoardConflictError();
    const parsed = parseAvailability({ units: data.units });
    // The defensive public parser may drop a malformed row. Writing that
    // reduced array back would silently erase it, so stop for manual review.
    if (!parsed || parsed.units.length !== data.units.length) throw new BoardConflictError();
    const change = replaceAvailabilityUnit(parsed.units, original, candidate);
    if (change.error === "missing" || change.error === "changed") throw new BoardConflictError();
    if (change.error) throw new Error(`Invalid apartment edit: ${change.error}`);
    transaction.set(reference, {
      units: change.units,
      fileName: typeof data.fileName === "string" ? data.fileName.slice(0, 200) : "",
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  });
  const board = await readBoardOnce(slug);
  if (!board) throw new Error("Saved apartment could not be read.");
  return board;
}

/** No board: the project page goes back to how it was without one. */
export async function deleteBoard(slug: string) {
  await deleteDoc(doc(getDb(), COLLECTIONS.availability, slug));
}
