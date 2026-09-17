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
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
