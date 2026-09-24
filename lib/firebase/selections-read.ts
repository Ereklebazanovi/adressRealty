import { cache } from "react";
import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { decodeFields } from "./projects-read";
import {
  parseSelection,
  SELECTION_ID_PATTERN,
  type SelectionDoc,
} from "../selections";

/**
 * One selection, read the way the public site reads everything: over REST,
 * unauthenticated, with the rules deciding. `get` is public on this
 * collection and `list` is not, so this can fetch a document whose id it
 * already has and can never enumerate the others.
 */

/** A link is opened from a chat; it must not hang on a cold connection. */
const TIMEOUT_MS = 8_000;

/**
 * The selection, `null` when there is no such selection, and a thrown error
 * when Firestore could not be asked.
 *
 * The difference is the whole point of the three outcomes. A mistyped or
 * unknown id is a 404. A failed read is not - telling a client "this page
 * does not exist" about a link their broker sent an hour ago, because a
 * request timed out, is worse than the error page that invites a retry.
 *
 * 403 counts as "no such selection": it is what an unpublished ruleset
 * answers, and under that ruleset no selection could have been created.
 *
 * `revalidate` is for the share card, which may be cached: the contents never
 * change after creation. The page passes nothing and reads fresh every time,
 * because revocation and the live prices beside it must show at once.
 * Wrapped in React's `cache`, so the page and its metadata share one read.
 */
export const readSelection = cache(
  async (
    id: string,
    revalidate?: number,
  ): Promise<SelectionDoc | null> => {
    // Checked before the request, so a garbage path segment costs nothing.
    if (!SELECTION_ID_PATTERN.test(id) || !isFirebaseConfigured) return null;

    const { projectId, apiKey } = firebaseConfig();
    const url =
      `https://firestore.googleapis.com/v1/projects/${projectId}` +
      `/databases/(default)/documents/${COLLECTIONS.selections}/${id}` +
      `?key=${apiKey}`;

    const response = await fetch(url, {
      ...(revalidate ? { next: { revalidate } } : { cache: "no-store" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) {
      throw new Error(`Selection read failed with ${response.status}`);
    }

    const body = (await response.json()) as { fields?: unknown };
    return parseSelection(id, decodeFields(body.fields));
  },
);
