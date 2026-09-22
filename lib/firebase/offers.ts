import { firebaseConfig } from "./config";
import { COLLECTIONS } from "./collections";

/**
 * The record of an offer that was actually sent.
 *
 * Written over the REST API with the broker's own ID token rather than
 * through the client SDK, for two reasons. The write happens in the route
 * handler, immediately after Resend accepts the message, so a broker who
 * closes the tab still gets a record — a panel-side write would lose it. And
 * carrying the caller's token means the security rules decide whether this is
 * allowed, exactly as `verifyAdmin` does one function over, rather than a
 * route handler asserting it on its own authority.
 *
 * Why keep it at all: the first question a broker asks about a client is
 * whether anyone has already written to them, and the second is what price
 * they were quoted. Neither is answerable from Resend's dashboard, which
 * knows addresses and not projects.
 */

/** The write is a side note to a send that already succeeded; it must not hang. */
const TIMEOUT_MS = 5_000;

export type OfferRecord = {
  /** The client's address. */
  to: string;
  projectSlug: string;
  /** The project's brand name, copied so the log reads without a join. */
  projectName: string;
  locale: string;
  /** The apartment, resolved to the name the client saw. */
  planName: string | null;
  /** Whether the broker wrote something of their own above the facts. */
  hasNote: boolean;
  /** From the token, never from the request body. */
  sentBy: string;
  sentByEmail: string | null;
  /** Resend's id for the message, which is what their delivery log is keyed by. */
  messageId: string;
};

/** Firestore's typed-value envelope. */
type Value =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null };

const str = (value: string | null): Value =>
  value === null ? { nullValue: null } : { stringValue: value };

/**
 * Append one offer to the log. Never throws.
 *
 * A failed write here must not turn a delivered email into an error the
 * broker sees: the client has the message, and telling the office it failed
 * would have them send it a second time. It is logged instead.
 */
export async function logOffer(
  record: OfferRecord,
  idToken: string,
): Promise<void> {
  const { projectId } = firebaseConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}` +
        `/databases/(default)/documents/${COLLECTIONS.offers}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          fields: {
            to: str(record.to),
            projectSlug: str(record.projectSlug),
            projectName: str(record.projectName),
            locale: str(record.locale),
            planName: str(record.planName),
            hasNote: { booleanValue: record.hasNote },
            sentBy: str(record.sentBy),
            sentByEmail: str(record.sentByEmail),
            messageId: str(record.messageId),
            /*
             * The server's clock, not a `serverTimestamp()` sentinel: a plain
             * REST create cannot carry one, that needs a `:commit` with a
             * field transform. The rules therefore check that this is a
             * timestamp rather than that it equals `request.time`, which is a
             * weaker guarantee than `leads` gets and deliberately so — a lead
             * is written by an anonymous visitor, this by a verified broker.
             */
            sentAt: { timestampValue: new Date().toISOString() },
          },
        }),
        signal: controller.signal,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("[offers] log write rejected", {
        status: response.status,
        detail: detail.slice(0, 300),
        to: record.to,
        projectSlug: record.projectSlug,
      });
    }
  } catch (error) {
    console.error("[offers] log write failed", {
      error: error instanceof Error ? error.message : error,
      to: record.to,
      projectSlug: record.projectSlug,
    });
  } finally {
    clearTimeout(timer);
  }
}
