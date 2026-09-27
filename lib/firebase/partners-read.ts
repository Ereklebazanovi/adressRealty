import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { PAGES_TAG } from "./pages-read";
import { decodeFields } from "./projects-read";
import { parsePartner, visiblePartners, type Partner } from "../partners";

/**
 * The active partners, for the home page's strip and the tour page. On the
 * pages tag like the rest of the panel's content; any failure is an empty
 * list, and an empty list hides the strip.
 */
export async function readPartners(): Promise<Partner[]> {
  if (!isFirebaseConfigured) return [];
  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.partners}` +
    `?key=${apiKey}&pageSize=100`;
  try {
    const response = await fetch(url, {
      next: { revalidate: 3600, tags: [PAGES_TAG] },
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { documents?: unknown };
    if (!Array.isArray(body.documents)) return [];
    return visiblePartners(
      body.documents
        .map((entry) => {
          const document = entry as { name?: unknown; fields?: unknown };
          const id = typeof document.name === "string" ? document.name.split("/").pop() ?? "" : "";
          return parsePartner(id, decodeFields(document.fields));
        })
        .filter((entry): entry is Partner => entry !== null),
    );
  } catch {
    return [];
  }
}
