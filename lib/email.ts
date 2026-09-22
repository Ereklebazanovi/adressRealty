/**
 * Outgoing mail, through Resend.
 *
 * The transport and nothing else: what a message is made of lives next door
 * in `lead-alert.ts`, so a second kind of mail (the confirmation the visitor
 * is eventually owed) is a new composer against this same `sendEmail`.
 *
 * No SDK. The `resend` package is a typed wrapper around one POST with a
 * bearer token, and it arrives with its own retry policy and its own idea of
 * how long to wait — both of which are wrong here. Every call into this
 * module runs inside `after()`, on time borrowed at the tail of a serverless
 * invocation that is already being timed out by the platform, so it has to
 * fail fast rather than retry into a kill. `lib/translate.ts` talks to
 * MyMemory the same way, for the same reason.
 */

const ENDPOINT = "https://api.resend.com/emails";

/**
 * Shorter than the Firestore write's window on purpose.
 *
 * By the time this runs the visitor already has their answer and the lead is
 * already in the database; what is left is a notification. Holding the
 * invocation open for it risks the platform killing the function mid-send,
 * which loses the log line that would have told anyone it failed.
 */
const SEND_TIMEOUT_MS = 6_000;

export type OutgoingEmail = {
  /** RFC 5322: `Address Realty <info@adressrealty.com>` or a bare address. */
  from: string;
  to: string[];
  /**
   * Where a reply should land, when that is not the `from` address.
   *
   * This exists because `info@adressrealty.com` is a From line and not yet a
   * mailbox: the domain publishes no MX record, so a client who hits Reply on
   * a message sent from it is writing into nowhere. An offer sent by a broker
   * therefore carries that broker's own address here, which is both a working
   * inbox and the right destination — the reply reaches the person who made
   * the offer rather than a shared tray.
   */
  replyTo?: string;
  subject: string;
  html: string;
  /**
   * Required rather than optional. A message with no text part is scored as
   * spam by most filters, and the preview line under the subject — which on
   * a phone is the whole of what a broker reads before deciding to open it —
   * is built from it.
   */
  text: string;
};

/** Whether this deployment can send at all. */
export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/**
 * Send one message. Returns Resend's id for it, which is what you quote to
 * support and what the dashboard's delivery log is keyed by.
 *
 * Throws on anything other than a 2xx, including a timeout. Callers are
 * expected to catch: nothing in this codebase should fail a visitor's request
 * because a notification did not go out.
 */
export async function sendEmail(email: OutgoingEmail): Promise<string> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    throw new Error("RESEND_API_KEY is not set.");
  }
  if (email.to.length === 0) {
    throw new Error("No recipients.");
  }

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    /*
     * Built key by key rather than serialising `email` as it stands.
     *
     * The REST API spells this field `reply_to`; only the SDK accepts the
     * camelCase form and converts it. Passing the object through untouched
     * would send `replyTo`, which Resend does not recognise and does not
     * complain about — the message would go out with no Reply-To at all and
     * nothing anywhere would say so.
     */
    body: JSON.stringify({
      from: email.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    // Resend answers a rejection with JSON explaining it — an unverified
    // domain, a malformed `from`, a revoked key. Worth carrying into the log
    // verbatim, because every one of those is a deployment mistake that looks
    // identical from the outside: silence.
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Resend responded ${response.status}: ${detail.slice(0, 300)}`,
    );
  }

  const body = (await response.json().catch(() => null)) as {
    id?: string;
  } | null;
  return body?.id ?? "";
}
