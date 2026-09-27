import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { PAGES_TAG } from "./pages-read";
import { decodeFields } from "./projects-read";
import { parseBroker, visibleBrokers, type Broker } from "../brokers";

/**
 * The active brokers, for every public page - read once in the locale layout
 * and handed down through `BrokersProvider`, like the settings.
 *
 * On the pages tag, so a broker saved in the panel is on the site after the
 * same revalidation as page copy and packages. Any failure is an empty list,
 * which the site treats as "no brokers yet": the forms simply do not offer a
 * choice, as they did before brokers existed.
 */
export async function readBrokers(): Promise<Broker[]> {
  if (!isFirebaseConfigured) return [];
  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.brokers}` +
    `?key=${apiKey}&pageSize=100`;
  try {
    const response = await fetch(url, {
      next: { revalidate: 3600, tags: [PAGES_TAG] },
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { documents?: unknown };
    if (!Array.isArray(body.documents)) return [];
    const parsed = body.documents
      .map((entry) => {
        const document = entry as { name?: unknown; fields?: unknown };
        const id = typeof document.name === "string" ? document.name.split("/").pop() ?? "" : "";
        return parseBroker(id, decodeFields(document.fields));
      })
      .filter((entry): entry is Broker => entry !== null);
    return visibleBrokers(parsed);
  } catch {
    return [];
  }
}
