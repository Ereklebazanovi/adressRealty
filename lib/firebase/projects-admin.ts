import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import type { Project } from "../data";
import {
  docFromProject,
  parseProjectDoc,
  toProject,
  withPlanIds,
  type ProjectDoc,
} from "../projects";
import { locationKey, locationOptionsOf, type LocationOption } from "../locations";

/**
 * Projects, from the admin panel's side.
 *
 * The site reads this collection; the repo demo portfolio is only a server
 * fallback and a protected import source. Importing it here would put every
 * demo VIP detail into the panel's downloadable JavaScript.
 */

export type ProjectRow = ProjectDoc & {
  updatedAt: Date | null;
  updatedBy: string | null;
};

function projectsRef() {
  return collection(getDb(), COLLECTIONS.projects);
}

function projectRef(slug: string) {
  return doc(getDb(), COLLECTIONS.projects, slug);
}

function rowFrom(snapshot: QueryDocumentSnapshot<DocumentData>): ProjectRow {
  const data = snapshot.data();
  return {
    ...parseProjectDoc(snapshot.id, data),
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
    updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : null,
  };
}

/**
 * Subscribe to the whole collection, newest edit first.
 *
 * Ordered by `updatedAt` rather than by name so the project someone was just
 * working on is at the top — which is nearly always the one they are coming
 * back to. A document written before that field existed sorts last, which is
 * also where an untouched import belongs.
 */
export function watchProjects(
  onRows: (rows: ProjectRow[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    query(projectsRef(), orderBy("updatedAt", "desc")),
    (snapshot) => onRows(snapshot.docs.map(rowFrom)),
    onError,
  );
}

/** One project for the editor. `null` when the slug does not exist. */
export async function readProject(slug: string): Promise<ProjectDoc | null> {
  const snapshot = await getDoc(projectRef(slug));
  if (!snapshot.exists()) return null;
  return parseProjectDoc(snapshot.id, snapshot.data());
}

/** True when the slug is already taken — checked before a create. */
export async function slugExists(slug: string) {
  const snapshot = await getDoc(projectRef(slug));
  return snapshot.exists();
}

/**
 * The locations the portfolio already uses, for the editor's suggestions.
 *
 * This is what stops "zero hardcoding" from turning into a portfolio where
 * one project is in "Batumi", the next in "batumi " and the third in
 * "ბათუმი" — three rows in the visitor's filter for one city. Choosing a
 * suggestion copies the whole five-language name across, so the second
 * project in a place is spelled exactly like the first in every language.
 *
 * Drafts are included on purpose: a broker who entered Telavi yesterday and
 * has not finished that project should still be offered Telavi today.
 *
 * A single read rather than a subscription — the list is needed once, when
 * the form opens, and a live one would move the dropdown under the cursor.
 */
export async function readProjectLocations(): Promise<LocationOption[]> {
  const snapshot = await getDocs(projectsRef());
  return locationOptionsOf(
    snapshot.docs.map((entry) => parseProjectDoc(entry.id, entry.data())),
  );
}

/**
 * The office's current, publishable portfolio, fetched only after the browser
 * has restored a broker session. Firestore rules remain the security boundary:
 * unlike server-rendered admin pages, this query carries the broker's own ID
 * token, and an account without an admin grant gets permission-denied.
 */
export async function readAdminPortfolio(): Promise<Project[]> {
  const snapshot = await getDocs(projectsRef());
  return snapshot.docs
    .map((entry) => parseProjectDoc(entry.id, entry.data()))
    .filter((entry) =>
      entry.plans.length > 0 &&
      Boolean(entry.name) &&
      Boolean(entry.image) &&
      Boolean(locationKey(entry.location)),
    )
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
    .map(toProject);
}

/**
 * Write one project.
 *
 * The document id *is* the slug, so there is no way for the two to disagree
 * and no way for a rename to silently orphan a URL — renaming means creating
 * a new project, which is the honest description of what it does to SEO.
 *
 * `slug` is not stored as a field: `parseProjectDoc` takes it from the id.
 */
export async function saveProject(document: ProjectDoc, uid: string) {
  const { slug, ...fields } = document;
  await setDoc(
    projectRef(slug),
    { ...fields, updatedAt: serverTimestamp(), updatedBy: uid },
    // Replace rather than merge: the editor always holds the complete
    // document, so a merge would leave removed plans and amenities behind.
    { merge: false },
  );
}

export async function deleteProject(slug: string) {
  await deleteDoc(projectRef(slug));
}

/** One under Firestore's 500-operation batch ceiling, with room to spare. */
const DELETE_CHUNK = 400;

/**
 * How many projects the collection holds.
 *
 * A full read rather than a count aggregation: the collection is a few dozen
 * documents at most, and the only caller is the reset screen, which has to
 * show the broker what it is about to destroy before it destroys it.
 */
export async function countProjects(): Promise<number> {
  const snapshot = await getDocs(projectsRef());
  return snapshot.size;
}

/**
 * Empty the collection.
 *
 * Deliberately not reachable from the panel's navigation — see
 * `app/admin/reset/page.tsx`. It exists because the alternative, deleting a
 * portfolio one document at a time in the Firebase console, is how somebody
 * ends up deleting the one they meant to keep.
 *
 * Chunked because a Firestore batch takes at most 500 operations, and looped
 * rather than read once so a collection larger than one chunk cannot leave a
 * tail behind. Returns how many documents actually went.
 */
export async function deleteAllProjects(): Promise<number> {
  let removed = 0;
  for (;;) {
    const snapshot = await getDocs(query(projectsRef(), limit(DELETE_CHUNK)));
    if (snapshot.empty) return removed;

    const batch = writeBatch(getDb());
    for (const entry of snapshot.docs) batch.delete(entry.ref);
    await batch.commit();

    removed += snapshot.size;
    // A short page means the collection is exhausted; no second round trip
    // just to be told it is empty.
    if (snapshot.size < DELETE_CHUNK) return removed;
  }
}

/** Steps of ten, so a project can be slotted between two without renumbering. */
const ORDER_STEP = 10;

/**
 * Import the server-held repo portfolio, and backfill what later fields left
 * missing.
 *
 * Several jobs, one button, because they are the same job from the broker's
 * side: make the database hold the portfolio the site shows.
 *
 * **Content is never overwritten.** A project already in the database keeps
 * every word of it — running this twice must not cost a week of edits. What it
 * will write to an existing document is a gap being filled, never an answer
 * being replaced:
 *
 *  - a missing `order`, which arrived after the first import and without which
 *    the showcase falls back to alphabetical instead of the curated order;
 *  - a missing apartment `id`, which arrived with links that point at one
 *    apartment and survive a reorder. `withPlanIds` fills in the id and leaves
 *    every other key of every row exactly as stored. Opening and saving a
 *    project does the same one project at a time; this does the portfolio.
 *
 * Returns what it actually did, so the UI can say so rather than claim success.
 */
export async function seedProjectsFromRepo(uid: string, idToken: string) {
  // The demo portfolio cannot live in a client module: even one VIP row in
  // that import becomes a public static chunk. The same admin check used by
  // the other protected routes gates this one-time import source instead.
  const response = await fetch("/api/admin/demo-projects", {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not read the repo portfolio");
  const repoProjects = (await response.json()) as Project[];
  if (!Array.isArray(repoProjects)) throw new Error("Invalid repo portfolio");
  const snapshot = await getDocs(projectsRef());
  const existing = new Map(snapshot.docs.map((entry) => [entry.id, entry.data()]));

  const repoOrder = new Map(
    repoProjects.map((project, index) => [
      project.slug,
      (index + 1) * ORDER_STEP,
    ]),
  );

  const missing = repoProjects.filter((project) => !existing.has(project.slug));

  // A project the broker created themselves sorts after the curated six.
  let nextOrder = (repoProjects.length + 1) * ORDER_STEP;

  /*
   * One update per document, carrying whichever gaps it has. Two updates to
   * the same document in one batch would each be checked against the rules
   * separately, and each has to carry its own `updatedAt` to pass.
   */
  const patches = snapshot.docs.flatMap((entry) => {
    const data = entry.data();
    const patch: Record<string, unknown> = {};
    if (typeof data.order !== "number") {
      patch.order = repoOrder.get(entry.id) ?? nextOrder++;
    }
    const plans = withPlanIds(data.plans);
    if (plans) patch.plans = plans;
    return Object.keys(patch).length ? [{ id: entry.id, patch }] : [];
  });
  const backfilled = patches.filter(({ patch }) => "order" in patch).length;
  const planIds = patches.filter(({ patch }) => "plans" in patch).length;

  if (missing.length === 0 && patches.length === 0) {
    return { imported: 0, backfilled: 0, planIds: 0, skipped: existing.size };
  }

  // One batch: either the whole import lands or none of it does, so a failure
  // halfway cannot leave a half-imported portfolio to reconcile by hand.
  const batch = writeBatch(getDb());

  for (const project of missing) {
    const { slug, ...fields } = docFromProject(
      project,
      repoOrder.get(project.slug) ?? nextOrder++,
    );
    batch.set(projectRef(slug), {
      ...fields,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  for (const { id, patch } of patches) {
    batch.update(projectRef(id), {
      ...patch,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }

  await batch.commit();

  return {
    imported: missing.length,
    backfilled,
    planIds,
    skipped: existing.size,
  };
}
