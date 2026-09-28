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

/** Up to 100 separate messages in one request. See `sendEmailBatch`. */
const BATCH_ENDPOINT = "https://api.resend.com/emails/batch";

/** Resend's own ceiling on one batch call. `MAX_BATCH` is stricter. */
export const RESEND_BATCH_LIMIT = 100;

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
  /** RFC 5322: `Adress Realty <info@adressrealty.com>` or a bare address. */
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
  /**
   * Extra headers. In practice, the `List-Unsubscribe` pair on a group send.
   *
   * Only meaningful for headers the mail clients read rather than display;
   * this is not a place to smuggle content.
   */
  headers?: Record<string, string>;
};

/** Whether this deployment can send at all. */
export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/**
 * One message in the shape the REST API expects.
 *
 * Built key by key rather than serialising `OutgoingEmail` as it stands.
 * The API spells the reply address `reply_to`; only the SDK accepts the
 * camelCase form and converts it. Passing the object through untouched would
 * send `replyTo`, which Resend does not recognise and does not complain
 * about — the message would go out with no Reply-To at all and nothing
 * anywhere would say so.
 */
function payloadOf(email: OutgoingEmail) {
  // Vercel may still have an older configured From display name. Keep its
  // verified address and any custom sender, correcting only our old brand.
  const legacyBrand = ["Address", "Realty"].join(" ");
  return {
    from: email.from.replaceAll(legacyBrand, "Adress Realty"),
    to: email.to,
    subject: email.subject,
    html: email.html,
    text: email.text,
    ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    ...(email.headers ? { headers: email.headers } : {}),
  };
}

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
    body: JSON.stringify(payloadOf(email)),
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

/**
 * Send many separate messages in one request.
 *
 * *Separate* is the whole point. This is not one email with fifty recipients:
 * each entry is its own message, addressed to one person, in that person's
 * language, greeting them by name, carrying an unsubscribe link that is theirs
 * alone. Nobody sees who else was written to, because as far as the mail
 * system is concerned nobody else was.
 *
 * That is also why it costs fifty against the daily quota rather than one.
 * Resend counts recipients, not requests — a `to` array of fifty would have
 * cost exactly the same and given every reader the other forty-nine
 * addresses.
 *
 * Returns the message ids in the order they were submitted, so the caller can
 * pair each with the contact it went to. Throws on a non-2xx: a batch is
 * accepted or rejected whole, so there is no partial success to unpick.
 */
export async function sendEmailBatch(
  emails: readonly OutgoingEmail[],
): Promise<string[]> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set.");
  if (emails.length === 0) return [];
  if (emails.length > RESEND_BATCH_LIMIT) {
    throw new Error(
      `A batch may carry at most ${RESEND_BATCH_LIMIT} messages; got ${emails.length}.`,
    );
  }

  const response = await fetch(BATCH_ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(emails.map(payloadOf)),
    // Longer than a single send: fifty messages are accepted in one round
    // trip, and this runs behind a button a broker is watching rather than on
    // a visitor's critical path.
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Resend responded ${response.status}: ${detail.slice(0, 300)}`,
    );
  }

  const body = (await response.json().catch(() => null)) as {
    data?: { id?: string }[];
  } | null;
  return (body?.data ?? []).map((entry) => entry?.id ?? "");
}
