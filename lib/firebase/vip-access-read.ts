import { cache } from "react";
import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { decodeFields } from "./projects-read";
import { VIP_ACCESS_ID_PATTERN, parseVipAccess, type VipAccessDoc } from "../vip";

/**
 * One member's link, read unauthenticated over REST with the rules deciding:
 * `get` is public on `vipAccess` and `list` is not, so this can open a link
 * whose id it holds and can never enumerate the others.
 *
 * The three outcomes of `readSelection`, for its reasons: `null` for no such
 * link (including 403, an unpublished ruleset under which none could exist),
 * and a thrown error when Firestore could not be asked - telling a paying
 * member their link does not exist because a request timed out would be
 * worse than the error page that invites a retry.
 *
 * Always fresh: a revoked link has to stop working the moment it is revoked.
 */
const TIMEOUT_MS = 8_000;

export const readVipAccess = cache(
  async (id: string): Promise<VipAccessDoc | null> => {
    if (!VIP_ACCESS_ID_PATTERN.test(id) || !isFirebaseConfigured) return null;

    const { projectId, apiKey } = firebaseConfig();
    const url =
      `https://firestore.googleapis.com/v1/projects/${projectId}` +
      `/databases/(default)/documents/${COLLECTIONS.vipAccess}/${id}` +
      `?key=${apiKey}`;

    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) throw new Error(`VIP link read failed with ${response.status}`);

    const body = (await response.json()) as { fields?: unknown };
    return parseVipAccess(id, decodeFields(body.fields));
  },
);
