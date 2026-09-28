import "server-only";

import { parseAvailability } from "../availability";
import { COLLECTIONS } from "./collections";
import { privilegedDb } from "./admin";

/** VIP apartment boards contain unit prices and are read only after a link check. */
export async function readPrivilegedAvailability(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const snapshot = await privilegedDb().collection(COLLECTIONS.availability).doc(slug).get();
  return snapshot.exists ? parseAvailability(snapshot.data()) : null;
}
