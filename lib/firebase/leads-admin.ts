import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import {
  isLeadStatus,
  LEAD_BUDGETS,
  LEAD_CHANNELS,
  LEAD_PREFERRED_CHANNELS,
  LEAD_PURPOSES,
  type LeadBudget,
  type LeadPreferredChannel,
  type LeadProject,
  type LeadPurpose,
  type LeadStatus,
  type LeadTourPackage,
  type LeadBroker,
  type LeadUnit,
} from "../leads";

/**
 * Every channel except `form`, for the activity half of the split.
 *
 * Derived rather than a second hardcoded list, so a channel added later to
 * `LEAD_CHANNELS` lands here on its own — see the note on `watchLeads` for
 * why that safety matters.
 */
const ACTIVITY_CHANNELS = LEAD_CHANNELS.filter(
  (channel) => channel !== "form",
);

/**
 * The leads pipeline, as the admin panel sees it.
 *
 * Runs in the browser as the signed-in broker, so every call here is subject
 * to the security rules — a non-admin account gets `permission-denied` rather
 * than an empty list, which is what lets the panel say so out loud.
 */

/** One row of the table. Firestore values, narrowed and dated. */
export type LeadRow = {
  id: string;
  /**
   * Null only in the instant between a local write and the server's
   * acknowledgement, when `serverTimestamp()` has not resolved yet.
   */
  createdAt: Date | null;
  statusChangedAt: Date | null;
  status: LeadStatus;
  channel: string;
  placement: string;
  locale: string;
  path: string;
  project: LeadProject | null;
  unit: LeadUnit | null;
  message: string | null;
  /** Both present only on a `form` lead; null on every click-through. */
  contactName: string | null;
  phone: string | null;
  /**
   * Present only when a form visitor chose to give one.
   *
   * Carried into the table so a broker can promote the lead straight into
   * the contact book: the address arrives with a name, with `consent`, and
   * with `locale` - which is the field the contact book cannot work out for
   * itself and the one that decides what language the next email is in.
   */
  email: string | null;
  /** Whether the visitor ticked the box. Never inferred from `email`. */
  consent: boolean;
  /**
   * The visitor's own answers, null when not given - which every lead before
   * 2026-09-26 is. Null never means "call", even though calling is what the
   * broker then does: the table shows nothing rather than an answer nobody
   * gave.
   */
  preferredChannel: LeadPreferredChannel | null;
  purpose: LeadPurpose | null;
  budget: LeadBudget | null;
  /** The package a tour booking asked for; null everywhere else. */
  tourPackage: LeadTourPackage | null;
  /** The broker the visitor asked for; null when they did not choose. */
  broker: LeadBroker | null;
  country: string | null;
};

/**
 * How many leads each half of the table holds.
 *
 * Per half, not in total — see `watchLeads`. The status filter is still
 * applied in memory, and that part remains deliberate: filtering it in the
 * query would need an index per status, and one side's whole pipeline fits in
 * one subscription at this agency's volume, which is also what makes the
 * per-status counts free.
 */
const PAGE = 250;

function toDate(value: unknown): Date | null {
  return value instanceof Timestamp ? value.toDate() : null;
}

function toText(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** A closed-set value, or null for anything the set does not hold. */
function toOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function toTourPackage(value: unknown): LeadTourPackage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = toText(raw.id);
  const name = toText(raw.name);
  return id && name ? { id, name } : null;
}

function toProject(value: unknown): LeadProject | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const slug = toText(raw.slug);
  const name = toText(raw.name);
  if (!slug || !name) return null;
  // `city` is what a lead recorded before locations became free text holds.
  return {
    slug,
    name,
    location: toText(raw.location) ?? toText(raw.city) ?? "",
  };
}

function toUnit(value: unknown): LeadUnit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  // `type` is the legacy key — "oneBed" and the rest. The table translates it.
  const name = toText(raw.name) ?? toText(raw.type);
  if (!name) return null;
  return {
    name,
    areaSqm: typeof raw.areaSqm === "number" ? raw.areaSqm : 0,
    priceFromUsd: typeof raw.priceFromUsd === "number" ? raw.priceFromUsd : 0,
  };
}

/**
 * Read one document defensively.
 *
 * Nothing here trusts the stored shape. These rows were written by the public
 * endpoint over the lifetime of the project, so an older lead can be missing
 * a field a newer column expects — and a table that throws on one bad row
 * shows the broker nothing at all.
 */
export function leadRowFromDoc(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): LeadRow {
  const data = snapshot.data();
  const context =
    data.context && typeof data.context === "object"
      ? (data.context as Record<string, unknown>)
      : {};

  return {
    id: snapshot.id,
    createdAt: toDate(data.createdAt),
    statusChangedAt: toDate(data.statusChangedAt),
    status: isLeadStatus(data.status) ? data.status : "new",
    channel: toText(data.channel) ?? "",
    placement: toText(data.placement) ?? "",
    locale: toText(data.locale) ?? "",
    path: toText(data.path) ?? "",
    project: toProject(data.project),
    unit: toUnit(data.unit),
    message: toText(data.message),
    // `contactName` rather than `name`, so a row never has two different
    // things called name — `project.name` is already one of them.
    contactName: toText(data.name),
    phone: toText(data.phone),
    email: toText(data.email),
    consent: data.consent === true,
    preferredChannel: toOneOf(data.preferredChannel, LEAD_PREFERRED_CHANNELS),
    purpose: toOneOf(data.purpose, LEAD_PURPOSES),
    budget: toOneOf(data.budget, LEAD_BUDGETS),
    tourPackage: toTourPackage(data.tourPackage),
    // Same {id, name} shape as the package, so the same reader serves.
    broker: toTourPackage(data.broker),
    country: toText(context.country),
  };
}

/** A focused admin flow must read its exact lead, not depend on the table's 250-row window. */
export async function readLeadOnce(id: string): Promise<LeadRow | null> {
  if (!id || id.includes("/")) return null;
  const snapshot = await getDoc(doc(leadsRef(), id));
  return snapshot.exists()
    ? leadRowFromDoc(snapshot as QueryDocumentSnapshot<DocumentData>)
    : null;
}

/**
 * Subscribe to one half of the pipeline, newest first.
 *
 * `onSnapshot` rather than a one-off read so a lead that arrives while the
 * broker is looking at the table appears without a refresh — and so a status
 * change made on one device shows up on the other.
 *
 * ## Why this is filtered in the query and not in memory
 *
 * It used to be one subscription for everything, split into requests and
 * click-throughs after the fact. That was wrong in a way that lost work: the
 * limit applied to the *mixed* stream, so on a site carrying paid traffic,
 * where WhatsApp click-throughs outnumber form enquiries roughly ten to one,
 * 250 rows was about two weeks — and the requests tab, which a broker
 * reasonably reads as "every enquiry", silently stopped at whatever few
 * happened to fall inside that window.
 *
 * Two queries cost a composite index (`channel`, `createdAt`) and are worth
 * it: each half now holds its own 250, so the tab a broker works from covers
 * months rather than days. `firestore.indexes.json` declares it; until it is
 * deployed, Firestore answers `failed-precondition` with a console link,
 * which `use-leads.ts` puts on screen rather than swallowing.
 */
export function watchLeads(
  /** `form` for the requests half; anything else for the click-throughs. */
  side: "requests" | "activity",
  onRows: (rows: LeadRow[]) => void,
  onError: (error: Error) => void,
) {
  /*
   * `in` on the activity side, not `!=`.
   *
   * The first attempt used `!=`, reasoning that a channel added later to
   * `LEAD_CHANNELS` should land in activity without a code change. That is
   * still true of `in` over `ACTIVITY_CHANNELS` — it is derived from the same
   * list — but `!=` has a constraint this query was quietly failing: with an
   * inequality filter, Firestore requires the *first* `orderBy` to be on the
   * same field the inequality is on. This orders by `createdAt`, not
   * `channel`, so the query never returned a result or an error — it just
   * never resolved, and the activity tab sat on "loading" forever.
   *
   * `in` carries no such restriction; it is equality on a small set, and the
   * composite index already declared for `==` covers it too.
   */
  const q = query(
    leadsRef(),
    where(
      "channel",
      side === "requests" ? "==" : "in",
      side === "requests" ? "form" : ACTIVITY_CHANNELS,
    ),
    orderBy("createdAt", "desc"),
    limit(PAGE),
  );

  return onSnapshot(
    q,
    (snapshot) => onRows(snapshot.docs.map(leadRowFromDoc)),
    onError,
  );
}

/**
 * Every request, once, for the Excel export.
 *
 * Not the subscription's `PAGE`. An export is the one place "everything"
 * has to mean everything - it is what the office archives and forwards - and
 * a file that silently stopped at 250 rows would repeat the exact mistake
 * the two-query split above was made to fix. The same filter and order as
 * `watchLeads`' requests half, so the composite index already declared serves
 * it and there is nothing new to deploy.
 */
export async function readAllRequests(): Promise<LeadRow[]> {
  const snapshot = await getDocs(
    query(
      leadsRef(),
      where("channel", "==", "form"),
      orderBy("createdAt", "desc"),
    ),
  );
  return snapshot.docs.map(leadRowFromDoc);
}

/**
 * Move a lead along the pipeline.
 *
 * Only these two fields are sent, which is also all the security rules will
 * accept on an update — the visitor's own answers are not editable, by either
 * the panel or a bug in it.
 */
export async function setLeadStatus(id: string, status: LeadStatus) {
  await updateDoc(doc(getDb(), COLLECTIONS.leads, id), {
    status,
    statusChangedAt: serverTimestamp(),
  });
}

/* ------------------------------ maintenance ------------------------------ */

/** One under Firestore's 500-operation batch ceiling, with room to spare. */
const DELETE_CHUNK = 400;

function leadsRef() {
  return collection(getDb(), COLLECTIONS.leads);
}

/**
 * How many leads exist, ignoring the table's own 250-row window.
 *
 * Only the reset screen calls this, and it has to state the real figure: "250"
 * when there are 900 is the difference between an informed decision and a
 * surprise.
 */
export async function countLeads(): Promise<number> {
  const snapshot = await getDocs(leadsRef());
  return snapshot.size;
}

/**
 * Empty the pipeline.
 *
 * The one irreversible action in the panel: a lead is the record of somebody
 * who asked to be called, and nothing else in this system holds a second copy
 * of it. Guarded accordingly at the only place it is called from.
 *
 * Chunked and looped for the same reason as the projects wipe — a batch takes
 * at most 500 operations, and a single read would leave a tail behind on a
 * collection bigger than one page.
 */
export async function deleteAllLeads(): Promise<number> {
  let removed = 0;
  for (;;) {
    const snapshot = await getDocs(query(leadsRef(), limit(DELETE_CHUNK)));
    if (snapshot.empty) return removed;

    const batch = writeBatch(getDb());
    for (const entry of snapshot.docs) batch.delete(entry.ref);
    await batch.commit();

    removed += snapshot.size;
    if (snapshot.size < DELETE_CHUNK) return removed;
  }
}
