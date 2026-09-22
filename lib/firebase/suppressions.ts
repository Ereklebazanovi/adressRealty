import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseConfig } from "./config";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { suppressionId, type SuppressionReason } from "../suppressions";

/**
 * Reading and writing the suppression list.
 *
 * The write has no credentials, because the thing doing it is Resend calling
 * a webhook rather than a person. It is safe for the same reason the
 * unsubscribe endpoint is: the rule allows one document shape and the only
 * effect a forged write can have is to stop mail to an address whose owner
 * could have stopped it themselves. The route verifies the signature before
 * it gets here; the rules bound what happens if that check were ever wrong.
 *
 * The read is the broker's, before a send.
 */

const TIMEOUT_MS = 8_000;

/**
 * Record that an address bounced or complained. Never throws.
 *
 * A failure here loses one suppression, not a message - and the caller is a
 * webhook whose retry we do not want to provoke over a Firestore hiccup.
 * Logged instead, with the hash rather than the address: there is no reason
 * for a plaintext address to reach the platform logs.
 */
export async function suppress(
  email: string,
  reason: SuppressionReason,
): Promise<void> {
  const id = suppressionId(email);
  try {
    await setDoc(doc(getDb(), COLLECTIONS.suppressions, id), {
      reason,
      // Required to equal `request.time` by the rule, which a client-supplied
      // clock could not satisfy.
      at: serverTimestamp(),
    });
  } catch (error) {
    console.error("[suppressions] write failed", {
      error: error instanceof Error ? error.message : error,
      id,
      reason,
    });
  }
}

/**
 * Which of these addresses must not be written to. Returns the set of
 * suppressed addresses, in the same spelling they were passed in.
 *
 * One `batchGet` of computed ids, so fifty addresses cost one round trip and
 * no index. A failure returns an empty set rather than throwing: a send that
 * could not check is better than a send that did not happen, and a bounced
 * address costs one wasted message rather than a lost client.
 */
export async function readSuppressed(
  emails: readonly string[],
  idToken: string,
): Promise<Set<string>> {
  if (emails.length === 0) return new Set();

  const { projectId } = firebaseConfig();
  const byId = new Map(emails.map((email) => [suppressionId(email), email]));

  try {
    const response = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}` +
        `/databases/(default)/documents:batchGet`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          documents: [...byId.keys()].map(
            (id) =>
              `projects/${projectId}/databases/(default)/documents/` +
              `${COLLECTIONS.suppressions}/${id}`,
          ),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      },
    );
    if (!response.ok) return new Set();

    const body = (await response.json()) as { found?: { name?: string } }[];
    const hits = new Set<string>();
    for (const entry of Array.isArray(body) ? body : []) {
      const name = entry.found?.name;
      if (!name) continue;
      const email = byId.get(name.slice(name.lastIndexOf("/") + 1));
      if (email) hits.add(email);
    }
    return hits;
  } catch (error) {
    console.error("[suppressions] read failed", {
      error: error instanceof Error ? error.message : error,
      count: emails.length,
    });
    return new Set();
  }
}
