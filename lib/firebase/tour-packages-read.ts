import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { PAGES_TAG } from "./pages-read";
import { decodeFields } from "./projects-read";
import { parseTourPackage, visiblePackages, type TourPackage } from "../tour-packages";

/**
 * The active tour packages, in the panel's order, for /tour.
 *
 * On the pages tag, so a package saved in the panel is on the site after the
 * same `/api/revalidate` that refreshes the page copy. Any failure is an
 * empty list: /tour without packages is the page it was before they existed,
 * which is a working page, where an error would not be.
 */
export async function readTourPackages(): Promise<TourPackage[]> {
  if (!isFirebaseConfigured) return [];
  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.tourPackages}` +
    `?key=${apiKey}&pageSize=100`;
  try {
    const response = await fetch(url, {
      next: { revalidate: 3600, tags: [PAGES_TAG] },
    });
    if (!response.ok) return [];
    // An empty collection comes back as `{}`, without `documents`.
    const body = (await response.json()) as { documents?: unknown };
    if (!Array.isArray(body.documents)) return [];
    const parsed = body.documents
      .map((entry) => {
        const document = entry as { name?: unknown; fields?: unknown };
        const id = typeof document.name === "string" ? document.name.split("/").pop() ?? "" : "";
        return parseTourPackage(id, decodeFields(document.fields));
      })
      .filter((entry): entry is TourPackage => entry !== null);
    return visiblePackages(parsed);
  } catch {
    return [];
  }
}
