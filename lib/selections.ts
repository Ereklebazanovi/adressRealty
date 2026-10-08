import type { Project, UnitPlan } from "./data";
import { isLocale, type Locale } from "./i18n";
import { PLAN_ID_PATTERN } from "./projects";

/**
 * A curated selection: up to four apartments a broker picked for one client,
 * behind a personal link at `/[locale]/s/{id}`.
 *
 * The link is the whole of the access control, which shapes everything here.
 * The page reads the document unauthenticated over REST (there is no service
 * account), so the rules allow a `get` to anyone holding the id and a `list`
 * to nobody but a broker. Firestore cannot hide one field of a readable
 * document, so **this document holds nothing the client would not see on the
 * page anyway**: no phone, no email. `contactId` is the way back to the
 * contact book, and it is safe to expose - an unsubscribe token signs the id
 * with a server secret, so knowing it grants nothing.
 *
 * A broker may edit a selection after it is sent: the name it greets, the
 * opening words, the apartments and their notes. That replaced a first rule
 * of "never edited, duplicate instead", which turned a typo in a note into a
 * new link, a revoked old one and a second message to the client. What stays
 * fixed is the language and the contact - the link's URL carries the one,
 * and the other is who the link was made for, so changing either is a new
 * link, which is what duplicating is for. Every edit stamps `editedAt`, and
 * the page tells the client it was updated. See `firestore.rules`.
 */

/** Twelve base62 characters: about 71 bits, and short enough to read aloud. */
export const SELECTION_ID_PATTERN = /^[A-Za-z0-9]{12}$/;

/** One apartment is a full scenario; five stops being a selection. */
export const MAX_SELECTION_ITEMS = 4;

/**
 * The visit at which a selection becomes a phone call.
 *
 * Visits, not page loads: `ViewBeacon` already drops the broker's own looks,
 * glances under two seconds and reloads within a session. The first visit is
 * checking what arrived; the second is often showing it to a spouse; a third,
 * on its own, is somebody deciding - the moment a call helps rather than
 * interrupts. One number, read by the office alert and by the panel's list,
 * so the email and the row can never disagree about who is hot.
 */
export const HOT_VIEW_COUNT = 3;

export const SELECTION_LIMITS = {
  recipientName: 120,
  intro: 600,
  note: 280,
  slug: 80,
  name: 200,
} as const;

/**
 * What the client was shown, frozen when the apartment was added.
 *
 * Never rendered as the price - the page always reads the live apartment.
 * It exists for the two cases where live data cannot answer: the apartment
 * was deleted or its project unpublished, and the card still has to say
 * which apartment it was; and the panel asking "has the price moved since
 * we sent this?". `planName` is already in the selection's language.
 *
 * An edit keeps the snapshot of every apartment that was already there and
 * takes a fresh one only for an apartment it adds. Re-freezing on each edit
 * would quietly reset "price changed" every time a broker fixed a typo.
 */
export type SelectionSnapshot = {
  projectName: string;
  planName: string;
  areaSqm: number;
  priceFromUsd: number;
};

export type SelectionItem = {
  projectSlug: string;
  /** `UnitPlan.id` - never the array index, which a reorder would repoint. */
  planId: string;
  /**
   * The broker's words about this apartment.
   *
   * One language, not `Localized`: this is one message to one person, in the
   * language they were written to. It is also where a price quoted for a
   * specific unit goes - there is deliberately no field for that.
   */
  note: string;
  snapshot: SelectionSnapshot;
};

export type SelectionDoc = {
  /** The document id, and the last segment of the link. */
  id: string;
  locale: Locale;
  /** How the page addresses the client. Empty means the unnamed greeting. */
  recipientName: string;
  contactId: string | null;
  /** The broker's opening words, above the apartments. */
  intro: string;
  items: SelectionItem[];
  createdBy: string;
  /** ISO strings, whichever way the document was read. */
  createdAt: string | null;
  /** The last broker edit. Absent on a selection never edited. */
  editedAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
};

/** One apartment as the page renders it: the stored item, joined to live data. */
export type ResolvedItem =
  | {
      state: "available" | "soldOut" | "unavailable";
      item: SelectionItem;
      project: Project;
      plan: UnitPlan;
    }
  /** The project is unpublished or gone, or the apartment was deleted. */
  | { state: "gone"; item: SelectionItem };

/* --------------------------------- ids ----------------------------------- */

const BASE62 =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * A fresh selection id.
 *
 * Rejection-sampled: a byte is used only below 248, the largest multiple of
 * 62 that fits, so every symbol is equally likely. Taking `byte % 62` of all
 * 256 values would make the first eight symbols more likely than the rest -
 * a small bias, but this string is the only lock on the page.
 */
export function newSelectionId(): string {
  let id = "";
  while (id.length < 12) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < 248 && id.length < 12) id += BASE62[byte % 62];
    }
  }
  return id;
}

/* -------------------------------- parsing -------------------------------- */

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function count(value: unknown): number {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0
    ? Math.round(parsed)
    : 0;
}

/**
 * A timestamp as an ISO string, from either reader.
 *
 * The REST decoder hands back `timestampValue` as a string; the panel's SDK
 * hands back a `Timestamp`. Both end up here, so both are accepted.
 */
function isoOf(value: unknown): string | null {
  if (typeof value === "string") {
    return Number.isNaN(Date.parse(value)) ? null : value;
  }
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    const date = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function parseItem(value: unknown): SelectionItem | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;

  const projectSlug = str(raw.projectSlug, SELECTION_LIMITS.slug);
  const planId = typeof raw.planId === "string" ? raw.planId : "";
  // Without both there is nothing to look up, and nothing a card could say.
  if (!projectSlug || !PLAN_ID_PATTERN.test(planId)) return null;

  const snap =
    raw.snapshot && typeof raw.snapshot === "object"
      ? (raw.snapshot as Record<string, unknown>)
      : {};

  return {
    projectSlug,
    planId,
    note: str(raw.note, SELECTION_LIMITS.note),
    snapshot: {
      projectName: str(snap.projectName, SELECTION_LIMITS.name),
      planName: str(snap.planName, SELECTION_LIMITS.name),
      areaSqm: count(snap.areaSqm),
      priceFromUsd: count(snap.priceFromUsd),
    },
  };
}

/**
 * Read one untrusted document, or `null` when there is nothing to show.
 *
 * Forgiving field by field, like `parseProjectDoc`: an item it cannot use is
 * dropped and the rest still render. What it will not do is invent a page -
 * an unknown language or no usable apartment at all is `null`, which the
 * route turns into the 404 a mistyped link deserves.
 */
export function parseSelection(id: string, data: unknown): SelectionDoc | null {
  if (!SELECTION_ID_PATTERN.test(id)) return null;
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  if (typeof raw.locale !== "string" || !isLocale(raw.locale)) return null;

  const seen = new Set<string>();
  const items: SelectionItem[] = [];
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    const item = parseItem(entry);
    if (!item) continue;
    // The same apartment twice is one apartment.
    const key = `${item.projectSlug}/${item.planId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length === MAX_SELECTION_ITEMS) break;
  }
  if (items.length === 0) return null;

  return {
    id,
    locale: raw.locale,
    recipientName: str(raw.recipientName, SELECTION_LIMITS.recipientName),
    contactId:
      typeof raw.contactId === "string" && raw.contactId ? raw.contactId : null,
    intro: str(raw.intro, SELECTION_LIMITS.intro),
    items,
    createdBy: str(raw.createdBy, 200),
    createdAt: isoOf(raw.createdAt),
    editedAt: isoOf(raw.editedAt),
    revokedAt: isoOf(raw.revokedAt),
    viewCount: count(raw.viewCount),
    firstViewedAt: isoOf(raw.firstViewedAt),
    lastViewedAt: isoOf(raw.lastViewedAt),
  };
}

/* ------------------------------- resolving ------------------------------- */

/**
 * Join each stored item to the live portfolio.
 *
 * `projects` is what the site publishes, so a project the panel has pulled
 * back to draft resolves to `gone` exactly as a deleted one does: if a
 * visitor could not open it from the catalogue, a client cannot be shown it
 * here either.
 */
export function resolveItems(
  selection: Pick<SelectionDoc, "items">,
  projects: readonly Project[],
): ResolvedItem[] {
  const bySlug = new Map(projects.map((project) => [project.slug, project]));
  return selection.items.map((item): ResolvedItem => {
    const project = bySlug.get(item.projectSlug);
    const plan = project?.plans.find((entry) => entry.id === item.planId);
    if (!project || !plan) return { state: "gone", item };
    return {
      // Board groups with no free apartments may be reserved or unreleased,
      // not sold. Keep legacy manual sold flags reading as before.
      state: plan.soldOut ? (plan.boardPlan ? "unavailable" : "soldOut") : "available",
      item,
      project,
      plan,
    };
  });
}

/**
 * This apartment's own price per square metre.
 *
 * Deliberately not `Project.pricePerSqmUsd`, which is the building's market
 * rate and the same figure for every apartment in it - on a page whose whole
 * job is comparing apartments, that number cannot tell two of them apart.
 * The agency chose this one, labelled on the page as the apartment's own.
 */
export function pricePerSqmOf(
  plan: Pick<UnitPlan, "priceFromUsd" | "areaSqm">,
): number {
  return plan.areaSqm > 0 ? Math.round(plan.priceFromUsd / plan.areaSqm) : 0;
}
