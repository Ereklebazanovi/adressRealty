/**
 * Firestore collection names.
 *
 * Referenced through this object rather than as inline strings so a rename is
 * one edit, and so the security rules, the admin panel and the lead pipeline
 * can never drift apart on a typo.
 */
export const COLLECTIONS = {
  /** Showcase projects. Still served from `lib/data.ts`; see README. */
  projects: "projects",
  /** Every enquiry click, written by `/api/leads`. Append-only. */
  leads: "leads",
  /** Singleton documents — exchange rate, contact numbers, feature flags. */
  settings: "settings",
  /**
   * Direct offers a broker emailed to a client, written by `/api/offers`.
   * Append-only, and readable only from the panel.
   */
  offers: "offers",
  /**
   * People a broker may write to: the contact book behind a group send.
   * Never public-read; the one public write is a recipient unsubscribing.
   */
  contacts: "contacts",
  /**
   * Addresses the mail system has ruled out: bounces and spam complaints,
   * written by the Resend webhook. Keyed by a hash of the address, which is
   * never stored in plaintext - see lib/suppressions.ts.
   */
  suppressions: "suppressions",
  /**
   * Curated selections behind the personal `/[locale]/s/{id}` links.
   * `get` is public (the id is the key), `list` is the panel's alone; the
   * only anonymous write is one view. See lib/selections.ts.
   */
  selections: "selections",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
