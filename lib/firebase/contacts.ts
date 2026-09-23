import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { firebaseConfig } from "./config";
import { COLLECTIONS } from "./collections";
import { getDb } from "./app";
import { isLocale } from "../i18n";
import { hasIdentity, isContactSource, type ContactRecord } from "../contacts";

/**
 * Contacts, from the server.
 *
 * Two jobs the panel cannot do. The dispatcher re-reads the selected contacts
 * with the broker's own token before sending, so the addresses that receive
 * a message are the ones stored rather than the ones a browser claimed; and a
 * recipient who clicks unsubscribe is nobody at all, so that write has to
 * happen here with no credentials and a rule narrow enough to make that safe.
 */

const TIMEOUT_MS = 8_000;

function documentPath(id: string): string {
  const { projectId } = firebaseConfig();
  return (
    `projects/${projectId}/databases/(default)/documents/` +
    `${COLLECTIONS.contacts}/${id}`
  );
}

function base(): string {
  const { projectId } = firebaseConfig();
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

async function post(path: string, body: unknown, idToken: string) {
  return fetch(`${base()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
}

/** Firestore's typed values, for the fields this module reads. */
type Fields = Record<string, Record<string, unknown>>;

const str = (fields: Fields, key: string): string | null => {
  const value = fields[key]?.stringValue;
  return typeof value === "string" && value ? value : null;
};

const stamp = (fields: Fields, key: string): string | null => {
  const value = fields[key]?.timestampValue;
  return typeof value === "string" && value ? value : null;
};

const flag = (fields: Fields, key: string): boolean | null => {
  const value = fields[key]?.booleanValue;
  return typeof value === "boolean" ? value : null;
};

/**
 * Read the selected contacts, as the broker.
 *
 * `:batchGet` rather than reading the collection and filtering: it is one
 * round trip for a known set of ids, it cannot quietly grow into a full
 * table scan as the book fills up, and a missing id comes back named so the
 * caller can tell "deleted" from "never existed".
 *
 * Ids the caller asked for that do not exist are simply absent from the
 * result. The dispatcher treats that as "not sendable" rather than as an
 * error: a contact deleted while the broker had the screen open should cost
 * that one message, not the whole send.
 */
export async function readContactsByIds(
  ids: readonly string[],
  idToken: string,
): Promise<ContactRecord[]> {
  if (ids.length === 0) return [];

  const response = await post(
    ":batchGet",
    { documents: ids.map(documentPath) },
    idToken,
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Firestore batchGet responded ${response.status}: ${detail.slice(0, 300)}`,
    );
  }

  const body = (await response.json()) as {
    found?: { name?: string; fields?: Fields };
  }[];

  const rows: ContactRecord[] = [];
  for (const entry of Array.isArray(body) ? body : []) {
    const found = entry.found;
    if (!found?.name || !found.fields) continue;

    const fields = found.fields;
    const email = str(fields, "email");
    const phone = str(fields, "phone");
    // Unreachable by any channel: nothing downstream can do anything with it.
    // A contact carrying only a number is kept and dropped later by the
    // dispatcher, which is where "cannot be emailed" is counted and reported.
    if (!hasIdentity({ email, phone })) continue;

    const locale = str(fields, "locale");
    const source = str(fields, "source");

    rows.push({
      id: found.name.slice(found.name.lastIndexOf("/") + 1),
      email,
      phone,
      name: str(fields, "name"),
      locale: locale && isLocale(locale) ? locale : null,
      source: isContactSource(source) ? source : "manual",
      note: str(fields, "note"),
      leadId: str(fields, "leadId"),
      consent: flag(fields, "consent"),
      createdAt: stamp(fields, "createdAt") ?? "",
      createdBy: str(fields, "createdBy") ?? "",
      lastSentAt: stamp(fields, "lastSentAt"),
      unsubscribedAt: stamp(fields, "unsubscribedAt"),
    });
  }

  return rows;
}

/**
 * Record that these contacts were written to. Never throws.
 *
 * One `:commit` for the whole group rather than a request each: fifty PATCHes
 * behind a button nobody is waiting on is fifty chances to be cut off
 * half-done. A failure here loses a column in the panel, not a message, so it
 * is logged and swallowed — the messages have already gone out by the time
 * this runs.
 */
export async function stampContactsSent(
  ids: readonly string[],
  idToken: string,
): Promise<void> {
  if (ids.length === 0) return;
  const now = new Date().toISOString();

  try {
    const response = await post(
      ":commit",
      {
        writes: ids.map((id) => ({
          update: {
            name: documentPath(id),
            fields: { lastSentAt: { timestampValue: now } },
          },
          updateMask: { fieldPaths: ["lastSentAt"] },
        })),
      },
      idToken,
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("[contacts] lastSentAt commit rejected", {
        status: response.status,
        detail: detail.slice(0, 300),
        count: ids.length,
      });
    }
  } catch (error) {
    console.error("[contacts] lastSentAt commit failed", {
      error: error instanceof Error ? error.message : error,
      count: ids.length,
    });
  }
}

/**
 * A recipient leaving, written with no credentials at all.
 *
 * The person clicking has no account and never will, so this goes through the
 * web SDK unauthenticated — the same path `saveLead` takes, and safe for the
 * same reason: the security rules allow exactly one field to be set here and
 * nothing else about a contact to be read, listed or changed. The worst a
 * forged request can achieve is to stop mail that the owner of the address
 * was entitled to stop anyway.
 *
 * `serverTimestamp()` rather than a clock read, because the rule requires the
 * value to equal `request.time` — a client-supplied time would be rejected.
 */
export async function markUnsubscribed(id: string): Promise<void> {
  await updateDoc(doc(getDb(), COLLECTIONS.contacts, id), {
    unsubscribedAt: serverTimestamp(),
  });
}
