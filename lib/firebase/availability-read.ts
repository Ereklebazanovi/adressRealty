import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { PROJECTS_TAG, decodeFields } from "./projects-read";
import { parseAvailability, type Availability } from "../availability";

/**
 * One project's availability board, for its page. On the projects tag, so
 * the panel's save - which refreshes every tag - shows the new board at once,
 * and cached for an hour like the project it belongs to.
 *
 * `null` for no board, a failed read or a board with nothing usable on it:
 * the project page then renders exactly as it did before boards existed.
 */
export async function readAvailability(slug: string, { fresh = false, strict = false }: { fresh?: boolean; strict?: boolean } = {}): Promise<Availability | null> {
  if (!isFirebaseConfigured || !/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.availability}/${slug}?key=${apiKey}`;
  try {
    const response = await fetch(url, fresh ? { cache: "no-store" } : { next: { revalidate: 3600, tags: [PROJECTS_TAG] } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Availability read failed.");
    const body = (await response.json()) as { fields?: unknown };
    const parsed = parseAvailability(decodeFields(body.fields));
    if (!parsed && strict) throw new Error("Availability has no usable rows.");
    return parsed;
  } catch (error) {
    // A portfolio must not advertise the old manual price when a board read
    // failed. Only an actual 404 means this is a project without a board.
    if (strict) throw error;
    return null;
  }
}
