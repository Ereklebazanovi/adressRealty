import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
import { projects as repoProjects } from "../data";
import {
  docFromProject,
  parseProjectDoc,
  type ProjectDoc,
} from "../projects";

/**
 * Projects, from the admin panel's side.
 *
 * This collection runs in parallel with `lib/data.ts` on purpose. The site is
 * still rendered from the repo; the panel writes here. Two sources of truth
 * is exactly the thing not to ship, so the switch is a single deliberate step
 * once the editor has been used in anger — and `toProject` is already the
 * whole of the read-side change.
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

/**
 * Import the six projects from `lib/data.ts`.
 *
 * So the broker's first sight of the panel is their own portfolio rather than
 * an empty table. Existing documents are left alone — this is an import, not
 * a reset, and running it twice must not overwrite a week of edits.
 *
 * Returns what it did, so the UI can say so rather than just claiming success.
 */
export async function seedProjectsFromRepo(uid: string) {
  const existing = new Set(
    (await getDocs(projectsRef())).docs.map((entry) => entry.id),
  );

  const toImport = repoProjects.filter((project) => !existing.has(project.slug));
  if (toImport.length === 0) {
    return { imported: 0, skipped: existing.size };
  }

  // One batch: six documents either all arrive or none do, so a failure
  // halfway cannot leave a half-imported portfolio to reconcile by hand.
  const batch = writeBatch(getDb());
  for (const project of toImport) {
    const { slug, ...fields } = docFromProject(project);
    batch.set(projectRef(slug), {
      ...fields,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  }
  await batch.commit();

  return { imported: toImport.length, skipped: existing.size };
}

/** How many projects the repo would contribute — for the import button. */
export const REPO_PROJECT_COUNT = repoProjects.length;
