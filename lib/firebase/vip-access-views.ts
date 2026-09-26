import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";

/**
 * Record one view of a member's VIP link, from `/api/vip-access/[id]/view`.
 *
 * The selection's view counter (`selection-views.ts`) with the alert taken
 * out: a member opening their own collection is not news the office needs
 * by email, only a figure the panel shows. Same rules shape - an anonymous
 * update of the three view fields, exactly one at a time, on the server's
 * clock - and the same transaction, because `firstViewedAt` is set once and
 * a revoked link is not counted.
 */
const TIMEOUT_MS = 8_000;

/** `true` when a view was counted. */
export async function recordVipView(id: string): Promise<boolean> {
  const db = getDb();
  const ref = doc(db, COLLECTIONS.vipAccess, id);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`View write timed out after ${TIMEOUT_MS}ms`)),
      TIMEOUT_MS,
    );
  });

  const write = runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return false;
    const data = snapshot.data();
    if (data.revokedAt != null) return false;
    const views = typeof data.viewCount === "number" ? data.viewCount : 0;
    tx.update(ref, {
      viewCount: views + 1,
      lastViewedAt: serverTimestamp(),
      ...(data.firstViewedAt == null ? { firstViewedAt: serverTimestamp() } : {}),
    });
    return true;
  });

  try {
    return await Promise.race([write, expiry]);
  } finally {
    clearTimeout(timer);
  }
}
