import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import {
  DEFAULT_SETTINGS,
  SETTINGS_DOC,
  parseSettings,
  type SiteSettings,
} from "../settings";

/**
 * Reading site settings for the public, static site.
 *
 * Over the Firestore REST API rather than the SDK, for three reasons that all
 * matter on the render path: it goes through `fetch`, so Next.js caches and
 * revalidates it natively; it keeps the entire Firestore SDK out of the
 * server bundle for 40 prerendered pages; and `settings` is public-read under
 * the security rules, so no credentials are involved at all.
 */

/** For a future `revalidateTag` call from the panel; see README. */
export const SETTINGS_TAG = "site-settings";

/**
 * How long a settings value may be stale.
 *
 * The rate and the office number change rarely, and every page on the site
 * carries them — so this is also the ISR window for the whole site. An hour
 * keeps the CDN useful; a redeploy picks up a change immediately.
 */
const REVALIDATE_SECONDS = 3600;

/** Firestore's REST value wrappers, flattened. Only the scalars we store. */
function decodeField(field: unknown): unknown {
  if (!field || typeof field !== "object") return undefined;
  const f = field as Record<string, unknown>;
  if ("stringValue" in f) return f.stringValue;
  if ("doubleValue" in f) return Number(f.doubleValue);
  if ("integerValue" in f) return Number(f.integerValue);
  if ("booleanValue" in f) return f.booleanValue;
  if ("nullValue" in f) return null;
  return undefined;
}

function decodeDocument(fields: unknown): Record<string, unknown> {
  if (!fields || typeof fields !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = decodeField(value);
  }
  return out;
}

/**
 * The live settings, or the signed-off defaults.
 *
 * Never throws and never leaves a page half-rendered: a missing document
 * (nobody has saved yet), an unconfigured deployment and a network failure
 * all resolve to `DEFAULT_SETTINGS`, which are the values already in the
 * repo. The worst case is a stale phone number, not a broken build.
 */
export async function readSiteSettings(): Promise<SiteSettings> {
  if (!isFirebaseConfigured) return DEFAULT_SETTINGS;

  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${COLLECTIONS.settings}/${SETTINGS_DOC}` +
    `?key=${apiKey}`;

  try {
    const response = await fetch(url, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [SETTINGS_TAG] },
    });

    // 404 is the ordinary case before the first save, not an error.
    if (!response.ok) return DEFAULT_SETTINGS;

    const body = (await response.json()) as { fields?: unknown };
    return parseSettings(decodeDocument(body.fields));
  } catch {
    return DEFAULT_SETTINGS;
  }
}
