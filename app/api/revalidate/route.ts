import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { firebaseConfig, isFirebaseConfigured } from "@/lib/firebase/config";
import { PROJECTS_TAG } from "@/lib/firebase/projects-read";
import { SETTINGS_TAG } from "@/lib/firebase/settings-read";

/**
 * POST /api/revalidate — drop the site's cached reads, now.
 *
 * The showcase and the settings are read through `fetch` with an hour-long
 * revalidate window. That window is the floor, not the ceiling: a broker who
 * has just published a project wants the link to work immediately, not at the
 * top of the hour. This endpoint is what closes that gap, and the panel calls
 * it after every save.
 *
 * ## Authenticating without a service account
 *
 * There is no Admin SDK in this project, so the caller's Firebase ID token is
 * verified against Google directly, in two steps that mirror what the rules
 * themselves check:
 *
 *  1. `accounts:lookup` proves the token is a real, unexpired token for *this*
 *     Firebase project and returns the uid. A forged or stale token fails here.
 *  2. `admins/{uid}` is then read back **with the caller's own token**, so the
 *     answer comes from the security rules rather than from this code. A valid
 *     token for an account with no admin grant gets nothing.
 *
 * Step 2 needs `allow get` on `admins/{uid}` for its owner — see
 * firestore.rules. Until those rules are published this returns 403, and the
 * panel treats that as "saved, cache will catch up within the hour" rather
 * than as a failed save.
 *
 * Worst case if this were open: someone could purge a CDN cache. Small, but
 * not nothing, and a four-line rule is cheaper than leaving it open.
 */

export const dynamic = "force-dynamic";

/** The panel is mid-interaction; a slow identity call must not hang it. */
const LOOKUP_TIMEOUT_MS = 6_000;

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

/** The uid behind an ID token, or null if the token is not valid. */
async function uidFromToken(idToken: string, apiKey: string) {
  const response = await fetchWithTimeout(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!response.ok) return null;

  const body = (await response.json()) as { users?: { localId?: string }[] };
  const uid = body.users?.[0]?.localId;
  return typeof uid === "string" && uid ? uid : null;
}

/**
 * Whether the security rules will hand this token its own admin document.
 *
 * Deliberately asks Firestore rather than deciding here: the rules are the
 * single definition of who a broker is, and this endpoint should not become a
 * second one that can drift from them.
 */
async function isAdmin(idToken: string, uid: string, projectId: string) {
  const response = await fetchWithTimeout(
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
      `/databases/(default)/documents/admins/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  return response.ok;
}

export async function POST(request: NextRequest) {
  if (!isFirebaseConfigured) {
    return json({ ok: false, error: "Firebase is not configured." }, 503);
  }

  const header = request.headers.get("authorization") ?? "";
  const idToken = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!idToken) {
    return json({ ok: false, error: "Missing bearer token." }, 401);
  }

  const { apiKey, projectId } = firebaseConfig();

  try {
    const uid = await uidFromToken(idToken, apiKey);
    if (!uid) {
      return json({ ok: false, error: "Invalid token." }, 401);
    }

    if (!(await isAdmin(idToken, uid, projectId))) {
      return json({ ok: false, error: "Not an admin." }, 403);
    }

    /*
     * Both tags, always. The two reads share one ISR window anyway, so
     * purging only one would leave the pages holding the other's stale copy
     * until the hour was up — which would look exactly like a bug.
     *
     * `{ expire: 0 }` rather than the documented `"max"` profile, and that is
     * the whole point of this endpoint. `"max"` serves stale content while it
     * revalidates in the background, so the broker who just published would
     * reload and still see the old page. Zero makes the next request block
     * until the new content is ready — one slow load, in exchange for the
     * change actually being there when they look.
     */
    revalidateTag(PROJECTS_TAG, { expire: 0 });
    revalidateTag(SETTINGS_TAG, { expire: 0 });

    return json({ ok: true, revalidated: [PROJECTS_TAG, SETTINGS_TAG] }, 200);
  } catch (error) {
    console.error("[revalidate] failed", {
      error: error instanceof Error ? error.message : error,
      collection: COLLECTIONS.projects,
    });
    return json({ ok: false, error: "Revalidation failed." }, 502);
  }
}
