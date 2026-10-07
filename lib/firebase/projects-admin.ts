import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import type { Project } from "../data";
import {
  parseProjectDoc,
  toProject,
  type ProjectDoc,
} from "../projects";
import { locationKey, locationOptionsOf, type LocationOption } from "../locations";
import { readBoardOnce } from "./availability-admin";
import { projectWithBoard } from "../project-board";
import { projectSaveFields } from "../project-save";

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
 * back to. A document written without that field sorts last, which is also
 * where an untouched import belongs.
 *
 * Sorted here, not with `orderBy`: Firestore leaves a document out of an
 * ordered query entirely when it lacks the field. Tbilisi Acres, written by
 * a script without `updatedAt`, was live on the site and missing from this
 * list (2026-10-07).
 */
export function watchProjects(
  onRows: (rows: ProjectRow[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    projectsRef(),
    (snapshot) => onRows(snapshot.docs.map(rowFrom).sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0))),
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
  return Promise.all(snapshot.docs
    .map((entry) => parseProjectDoc(entry.id, entry.data()))
    .filter((entry) =>
      entry.plans.length > 0 &&
      Boolean(entry.name) &&
      Boolean(entry.image) &&
      Boolean(locationKey(entry.location)),
    )
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
    .map(async (entry) => {
      const board = await readBoardOnce(entry.slug);
      return toProject(projectWithBoard(entry, board ? { units: board.units, updatedAt: null } : null));
    }));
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
  await setDoc(
    projectRef(document.slug),
    { ...projectSaveFields(document, uid), updatedAt: serverTimestamp() },
    // Replace rather than merge: the editor always holds the complete
    // document, so a merge would leave removed plans and amenities behind.
    { merge: false },
  );
}

export async function deleteProject(slug: string) {
  await deleteDoc(projectRef(slug));
}

