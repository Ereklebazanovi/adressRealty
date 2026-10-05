/**
 * Firestore collection names.
 *
 * Referenced through this object rather than as inline strings so a rename is
 * one edit, and so the security rules, the admin panel and the lead pipeline
 * can never drift apart on a typo.
 */
export const COLLECTIONS = {
  /** Private, owner-scoped chat proposals; tools never publish them. */
  projectDrafts: "projectDrafts",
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
  /**
   * Page content the office edits: `pages/vip` and, later, others. Public
   * read, panel write. Absent documents fall back to the repo's copy - see
   * lib/pages.ts.
   */
  pages: "pages",
  /**
   * Small files the office uploads for visitors to download - today the
   * bank-details PDF, `files/bank-details`. Stored in the document itself,
   * base64, because the project has no Storage bucket and adding one needs
   * a paid plan. Public read. See lib/files.ts.
   */
  files: "files",
  /**
   * VIP members' personal links, `/[locale]/vip/{id}`. The selection model:
   * `get` is public (the id is the key), `list` is the panel's alone, and
   * the only anonymous write is one view. See lib/vip.ts.
   */
  vipAccess: "vipAccess",
  /**
   * Tour packages, edited in the panel and listed on /tour when active.
   * Public read (list too: the site lists them), panel write. See
   * lib/tour-packages.ts.
   */
  tourPackages: "tourPackages",
  /**
   * The brokers, edited in the panel and shown on project pages and in the
   * call-back form. Public read (list too), panel write. See lib/brokers.ts.
   */
  brokers: "brokers",
  /**
   * Partners that are not developers - tour operator, law firm, bank. Public
   * read (list too), panel write. See lib/partners.ts.
   */
  partners: "partners",
  /**
   * Apartment availability, one document per project slug (2026-09-27): the
   * board uploaded from a spreadsheet. Public get (the project page reads its
   * own), panel list and write. See lib/availability.ts.
   */
  availability: "availability",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
