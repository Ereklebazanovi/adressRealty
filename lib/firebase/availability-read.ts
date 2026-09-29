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
export async function readAvailability(slug: string, { fresh = false }: { fresh?: boolean } = {}): Promise<Availability | null> {
  if (!isFirebaseConfigured || !/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.availability}/${slug}?key=${apiKey}`;
  try {
    const response = await fetch(url, fresh ? { cache: "no-store" } : { next: { revalidate: 3600, tags: [PROJECTS_TAG] } });
    if (!response.ok) return null;
    const body = (await response.json()) as { fields?: unknown };
    return parseAvailability(decodeFields(body.fields));
  } catch {
    return null;
  }
}
