import { createHash } from "node:crypto";
import { normalizeEmail } from "./contacts";

/**
 * Addresses that must not be written to again, whatever the contact book says.
 *
 * Distinct from `unsubscribedAt` on a contact, and the difference is who
 * decided. An unsubscribe is a person choosing to leave; a suppression is the
 * mail system reporting that an address is dead or that its owner pressed
 * "spam". The second needs to survive being re-pasted into the contact book
 * by a broker who does not know, so it lives outside the book rather than as
 * a flag on a row that can be deleted and recreated.
 *
 * ## Why the address is hashed
 *
 * The document id is the SHA-256 of the lowercased address, and the address
 * itself is never stored. Two consequences, both wanted:
 *
 *  - The collection is readable without disclosing anything. To learn whether
 *    an address is suppressed you must already know the address, because you
 *    need it to compute the id. A dump of the collection is a list of hashes
 *    and reasons, which names nobody.
 *  - A lookup is a document read by id rather than a query, so checking fifty
 *    addresses before a send is one `batchGet` and needs no index.
 *
 * Server-only: `node:crypto`, and the hash is computed where the address is
 * already in hand.
 */

export const SUPPRESSION_REASONS = ["bounced", "complained"] as const;
export type SuppressionReason = (typeof SUPPRESSION_REASONS)[number];

export function isSuppressionReason(
  value: unknown,
): value is SuppressionReason {
  return (
    typeof value === "string" &&
    (SUPPRESSION_REASONS as readonly string[]).includes(value)
  );
}

/** The document id for an address. Stable, and one-way. */
export function suppressionId(email: string): string {
  return createHash("sha256").update(normalizeEmail(email)).digest("hex");
}
