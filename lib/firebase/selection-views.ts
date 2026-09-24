import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { parseSelection, type SelectionDoc } from "../selections";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";

/**
 * Record one view of a selection. Server-side, from `/api/selections/[id]/view`.
 *
 * Through the web SDK and the web credentials, like `saveLead`, so the rules
 * are what authorise it: an anonymous update that may touch the three view
 * fields and nothing else, adds exactly one, and stamps the server's clock.
 * The worst a forged call achieves is an inflated counter on a link the
 * caller already holds.
 *
 * A transaction rather than a blind `increment`, because `firstViewedAt` is
 * set only on the first view - which needs a read - and a revoked selection
 * is not counted at all. Two first views racing is resolved by the retry.
 *
 * It returns the total it wrote, and that is what makes the hot-client alert
 * fire exactly once with no field to remember it by. Each commit adds exactly
 * one (the rules insist), so only one transaction ever moves the count from
 * two to three, and `runTransaction` resolves with the value from the attempt
 * that committed, never from a retried one. An `alertSentAt` flag would also
 * have been refused: the rule above lets an anonymous caller touch the three
 * view fields and nothing else.
 */

/** The browser has long since moved on; the invocation should too. */
const TIMEOUT_MS = 8_000;

/** A counted view: the new total, and the selection as the transaction read it. */
export type RecordedView = { viewCount: number; selection: SelectionDoc };

/** `null` when nothing was counted - no such selection, or a revoked one. */
export async function recordView(id: string): Promise<RecordedView | null> {
  const db = getDb();
  const ref = doc(db, COLLECTIONS.selections, id);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`View write timed out after ${TIMEOUT_MS}ms`)),
      TIMEOUT_MS,
    );
  });

  const write = runTransaction(db, async (tx): Promise<RecordedView | null> => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return null;
    const data = snapshot.data();
    if (data.revokedAt != null) return null;

    const views = typeof data.viewCount === "number" ? data.viewCount : 0;
    tx.update(ref, {
      viewCount: views + 1,
      lastViewedAt: serverTimestamp(),
      ...(data.firstViewedAt == null ? { firstViewedAt: serverTimestamp() } : {}),
    });

    // Counted even when the document will not parse; there is just nothing
    // to tell the office about it.
    const selection = parseSelection(id, data);
    return selection ? { viewCount: views + 1, selection } : null;
  });

  try {
    return await Promise.race([write, expiry]);
  } finally {
    // A pending timer would hold a serverless invocation open for the full
    // window after the write already resolved.
    clearTimeout(timer);
  }
}
