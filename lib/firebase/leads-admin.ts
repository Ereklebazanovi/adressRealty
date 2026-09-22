import {
  Timestamp,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { isLeadStatus, type LeadProject, type LeadStatus, type LeadUnit } from "../leads";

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
  country: string | null;
};

/**
 * How many leads the table holds.
 *
 * The query is a single `orderBy(createdAt desc)` and the status filter is
 * applied in memory. That is deliberate: filtering in the query would need a
 * composite index per status, and at a boutique agency's volume the whole
 * pipeline fits in one subscription anyway — which also makes the per-status
 * counts free. When the collection outgrows this, the move is a composite
 * index on (status, createdAt) plus a `where` clause, not a bigger limit.
 */
const PAGE = 250;

function toDate(value: unknown): Date | null {
  return value instanceof Timestamp ? value.toDate() : null;
}

function toText(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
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
    country: toText(context.country),
  };
}

/**
 * Subscribe to the pipeline, newest first. Returns the unsubscribe function.
 *
 * `onSnapshot` rather than a one-off read so a lead that arrives while the
 * broker is looking at the table appears without a refresh — and so a status
 * change made on one device shows up on the other.
 */
export function watchLeads(
  onRows: (rows: LeadRow[]) => void,
  onError: (error: Error) => void,
) {
  const q = query(leadsRef(), orderBy("createdAt", "desc"), limit(PAGE));

  return onSnapshot(
    q,
    (snapshot) => onRows(snapshot.docs.map(leadRowFromDoc)),
    onError,
  );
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
