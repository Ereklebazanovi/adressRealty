import "server-only";

import { projects as repoProjects } from "../demo-projects";
import type { Project } from "../data";
import { locationKey } from "../locations";
import { parseProjectDoc, toProject, type ProjectDoc } from "../projects";
import { COLLECTIONS } from "./collections";
import { privilegedDb } from "./admin";
import { readPrivilegedAvailability } from "./availability-privileged";
import { projectWithBoard } from "../project-board";

/**
 * Full portfolio for trusted server paths only. Admin pages must not call
 * this during server rendering: their HTML is a public shell, and doing so
 * would disclose the privileged result before the browser's auth gate runs.
 * Never fall back to demo VIP data after a credential or IAM failure.
 */
export async function readPrivilegedProjects(): Promise<Project[]> {
  const snapshot = await privilegedDb().collection(COLLECTIONS.projects).get();
  const docs = snapshot.docs.map((entry) => parseProjectDoc(entry.id, entry.data()));
  const rank = new Map(repoProjects.map((entry, index) => [entry.slug, (index + 1) * 10]));
  return Promise.all(docs
    .filter((doc) =>
      doc.plans.length > 0 &&
      Boolean(doc.name) &&
      Boolean(doc.image) &&
      Boolean(locationKey(doc.location)),
    )
    .sort((a: ProjectDoc, b: ProjectDoc) =>
      (a.order || rank.get(a.slug) || 1_000_000) - (b.order || rank.get(b.slug) || 1_000_000) ||
      a.slug.localeCompare(b.slug),
    )
    .map(async (doc) => toProject(projectWithBoard(doc, await readPrivilegedAvailability(doc.slug)))));
}

export async function readPrivilegedProject(slug: string): Promise<Project | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const doc = await privilegedDb().collection(COLLECTIONS.projects).doc(slug).get();
  if (!doc.exists) return null;
  const project = parseProjectDoc(slug, doc.data());
  return project.plans.length > 0 && project.name && project.image && locationKey(project.location)
    ? toProject(projectWithBoard(project, await readPrivilegedAvailability(slug)))
    : null;
}
