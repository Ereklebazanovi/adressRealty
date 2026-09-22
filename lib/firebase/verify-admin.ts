import { firebaseConfig } from "./config";

/**
 * Proving a request comes from a broker, without a service account.
 *
 * Two steps, and the second is the important one:
 *
 *  1. `accounts:lookup` proves the bearer token is a real, unexpired ID token
 *     for *this* Firebase project, and returns the uid. A forged or stale
 *     token fails here.
 *  2. `admins/{uid}` is read back **with the caller's own token**, so the
 *     answer to "is this a broker?" comes from the security rules rather than
 *     from a copy of that logic living in a route handler. The rules allow
 *     `get` on one's own grant only — never `list` — so this confirms an
 *     admin without letting anyone enumerate who else is one.
 *
 * Shared by `/api/revalidate` and `/api/cloudinary/sign`. Both are things
 * only the office should be able to do, and neither has any other way to
 * know who is asking.
 */

/** A route is mid-interaction with the panel; a slow identity call must not hang it. */
const TIMEOUT_MS = 6_000;

export type AdminCheck =
  | {
      ok: true;
      uid: string;
      /**
       * The broker's own sign-in address and display name, both straight off
       * the identity lookup that step 1 already performs.
       *
       * Read rather than discarded because `/api/offers` signs an offer with
       * the broker's name and points `Reply-To` at their inbox — and the only
       * trustworthy source for both is the token, not the request body. A
       * client that could name its own sender could send as anyone.
       *
       * `displayName` is frequently empty: an account created from the
       * Firebase console has an address and nothing else. Callers fall back.
       */
      email: string | null;
      displayName: string | null;
    }
  | { ok: false; status: 401 | 403; error: string };

async function fetchWithTimeout(url: string, init: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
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

/** The `Bearer <token>` value, or an empty string. */
export function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
}

export async function verifyAdmin(request: Request): Promise<AdminCheck> {
  const idToken = bearerToken(request);
  if (!idToken) {
    return { ok: false, status: 401, error: "Missing bearer token." };
  }

  const { apiKey, projectId } = firebaseConfig();

  const lookup = await fetchWithTimeout(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!lookup.ok) {
    return { ok: false, status: 401, error: "Invalid token." };
  }

  const body = (await lookup.json()) as {
    users?: { localId?: string; email?: string; displayName?: string }[];
  };
  const account = body.users?.[0];
  const uid = account?.localId;
  if (typeof uid !== "string" || !uid) {
    return { ok: false, status: 401, error: "Invalid token." };
  }

  const grant = await fetchWithTimeout(
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
      `/databases/(default)/documents/admins/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  if (!grant.ok) {
    return { ok: false, status: 403, error: "Not an admin." };
  }

  return {
    ok: true,
    uid,
    email: account.email?.trim() || null,
    displayName: account.displayName?.trim() || null,
  };
}
