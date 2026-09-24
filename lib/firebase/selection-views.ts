import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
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
 */

/** The browser has long since moved on; the invocation should too. */
const TIMEOUT_MS = 8_000;

export async function recordView(id: string): Promise<void> {
  const db = getDb();
  const ref = doc(db, COLLECTIONS.selections, id);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`View write timed out after ${TIMEOUT_MS}ms`)),
      TIMEOUT_MS,
    );
  });

  const write = runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    if (data.revokedAt != null) return;

    const views = typeof data.viewCount === "number" ? data.viewCount : 0;
    tx.update(ref, {
      viewCount: views + 1,
      lastViewedAt: serverTimestamp(),
      ...(data.firstViewedAt == null ? { firstViewedAt: serverTimestamp() } : {}),
    });
  });

  try {
    await Promise.race([write, expiry]);
  } finally {
    // A pending timer would hold a serverless invocation open for the full
    // window after the write already resolved.
    clearTimeout(timer);
  }
}
