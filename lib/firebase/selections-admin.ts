import {
  collection,
  doc,
  getDoc,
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
import {
  newSelectionId,
  parseSelection,
  type SelectionDoc,
  type SelectionItem,
} from "../selections";

/**
 * Selections, from the panel's side: the only place one is created, listed
 * or revoked. Through the client SDK as the signed-in broker, so the rules
 * decide - the same arrangement as the contact book.
 */

/** A broker's working list, not an archive. */
const LIST_LIMIT = 200;

function selectionsRef() {
  return collection(getDb(), COLLECTIONS.selections);
}

export type NewSelection = {
  locale: Locale;
  recipientName: string;
  contactId: string | null;
  intro: string;
  items: SelectionItem[];
};

/**
 * Create a selection and return its id.
 *
 * Every key is written, `null` where empty: the create rule compares fields
 * directly, and a key the SDK dropped for being `undefined` would fail it.
 * The view fields start at zero and null because the rule insists a new
 * selection cannot arrive already "opened".
 *
 * `setDoc` on an id that somehow existed would be an update, which the rules
 * refuse for these keys - so a collision fails loudly instead of overwriting
 * somebody else's link. At 71 random bits it is not going to happen.
 */
export async function createSelection(
  input: NewSelection,
  uid: string,
): Promise<string> {
  const id = newSelectionId();
  await setDoc(doc(selectionsRef(), id), {
    locale: input.locale,
    recipientName: input.recipientName,
    contactId: input.contactId,
    intro: input.intro,
    items: input.items.map((item) => ({
      projectSlug: item.projectSlug,
      planId: item.planId,
      note: item.note,
      snapshot: { ...item.snapshot },
    })),
    createdBy: uid,
    createdAt: serverTimestamp(),
    revokedAt: null,
    viewCount: 0,
    firstViewedAt: null,
    lastViewedAt: null,
  });
  return id;
}

/**
 * Save a broker's edit to a selection already created, and stamp it.
 *
 * Only the three keys the edit rule accepts, plus `editedAt` from the server
 * clock. The language and the contact are not in the argument at all - see
 * the rule for why they are fixed.
 */
export async function updateSelection(
  id: string,
  input: Pick<NewSelection, "recipientName" | "intro" | "items">,
) {
  await updateDoc(doc(selectionsRef(), id), {
    recipientName: input.recipientName,
    intro: input.intro,
    items: input.items.map((item) => ({
      projectSlug: item.projectSlug,
      planId: item.planId,
      note: item.note,
      snapshot: { ...item.snapshot },
    })),
    editedAt: serverTimestamp(),
  });
}

/** One selection, for editing or duplicating it. `null` when it is gone or unreadable. */
export async function readSelectionAdmin(
  id: string,
): Promise<SelectionDoc | null> {
  const snapshot = await getDoc(doc(selectionsRef(), id));
  return snapshot.exists() ? parseSelection(snapshot.id, snapshot.data()) : null;
}

/**
 * The list, newest first, live - so "opened 2 minutes ago" appears while the
 * broker is looking at the screen, which is exactly when it is worth a call.
 *
 * With `contactId`, one contact's selections. That is an equality filter
 * plus an order on another field, which needs the composite index declared
 * in `firestore.indexes.json`; unpublished, Firestore answers
 * `failed-precondition` with a console link, and the list shows that link.
 */
export function watchSelections(
  onRows: (rows: SelectionDoc[]) => void,
  onError: (error: Error) => void,
  { contactId }: { contactId?: string | null } = {},
) {
  const constraints = contactId
    ? [where("contactId", "==", contactId), orderBy("createdAt", "desc")]
    : [orderBy("createdAt", "desc")];

  return onSnapshot(
    query(selectionsRef(), ...constraints, limit(LIST_LIMIT)),
    (snapshot) => {
      const rows: SelectionDoc[] = [];
      for (const document of snapshot.docs) {
        // `serverTimestamps: "estimate"`, so a selection created this second
        // lists with a time instead of a blank while the write is in flight.
        const row = parseSelection(
          document.id,
          document.data({ serverTimestamps: "estimate" }),
        );
        if (row) rows.push(row);
      }
      onRows(rows);
    },
    onError,
  );
}

/**
 * Withdraw a link. Once: the rule refuses a second revoke, and there is no
 * un-revoke - a client who was shown "no longer active" should not later
 * find the same link working again with different prices behind it.
 */
export async function revokeSelection(id: string) {
  await updateDoc(doc(selectionsRef(), id), { revokedAt: serverTimestamp() });
}
