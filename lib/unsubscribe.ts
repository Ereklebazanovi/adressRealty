import { createHmac, timingSafeEqual } from "node:crypto";
import { localeUrl, type Locale } from "./i18n";
import { site } from "./site";

/**
 * Unsubscribe links, signed rather than stored.
 *
 * A token is an HMAC of the contact's document id, so nothing has to be
 * written when a contact is created and nothing has to be looked up to check
 * one. The id alone is not enough to unsubscribe somebody: without the secret
 * a token cannot be produced, and the handler refuses a request whose token
 * does not verify.
 *
 * Server-only — `node:crypto`, and a secret that must never reach a browser.
 * The panel never needs a token; only the dispatcher that writes the footer
 * does.
 *
 * ## Why this exists at all
 *
 * A single offer to one person who asked for it is correspondence. The same
 * message to fifty people is bulk mail, whatever the intent behind it, and
 * Gmail and Yahoo have required one-click unsubscribe from bulk senders since
 * 2024. Beyond the rule, it is the cheapest possible insurance: somebody who
 * can leave in one click does not press "spam" instead, and spam complaints
 * are what actually destroy a sending domain — taking the lead alerts down
 * with it.
 */

/** Long enough to be a secret, short enough to paste into a dashboard. */
const MIN_SECRET_LENGTH = 16;

export class UnsubscribeNotConfigured extends Error {
  constructor() {
    super(
      "UNSUBSCRIBE_SECRET is not set, or is too short. " +
        "Group sends are refused without it.",
    );
    this.name = "UnsubscribeNotConfigured";
  }
}

function secret(): string {
  const value = process.env.UNSUBSCRIBE_SECRET?.trim() ?? "";
  if (value.length < MIN_SECRET_LENGTH) throw new UnsubscribeNotConfigured();
  return value;
}

/** True when this deployment can sign a link, and so may send to a group. */
export function canUnsubscribe(): boolean {
  return (process.env.UNSUBSCRIBE_SECRET?.trim().length ?? 0) >= MIN_SECRET_LENGTH;
}

export function unsubscribeToken(contactId: string): string {
  return createHmac("sha256", secret())
    .update(contactId)
    .digest("base64url")
    // Half of a SHA-256 is 128 bits of tag, which is far past what guessing
    // could reach, and it keeps the link short enough to read in a footer.
    .slice(0, 22);
}

/** Constant-time, so a wrong token cannot be tuned by timing the answer. */
export function verifyUnsubscribeToken(
  contactId: string,
  token: string,
): boolean {
  let expected: string;
  try {
    expected = unsubscribeToken(contactId);
  } catch {
    return false;
  }
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The link a recipient sees, in their own language.
 *
 * A page rather than the endpoint, and that is not decoration: mail scanners
 * and link checkers fetch every URL in a message, so a `GET` that
 * unsubscribed on sight would quietly remove people who never clicked
 * anything. The page asks, and the button posts.
 */
export function unsubscribeUrl(contactId: string, locale: Locale): string {
  const query = new URLSearchParams({
    c: contactId,
    t: unsubscribeToken(contactId),
  });
  return `${localeUrl(site.url, locale, "unsubscribe")}?${query}`;
}

/**
 * The `List-Unsubscribe` header pair.
 *
 * This one *is* the endpoint, and it is allowed to act on a bare `POST`
 * without a confirmation screen — that is exactly what
 * `List-Unsubscribe-Post` declares, and what the mail clients call when the
 * reader uses their own unsubscribe button rather than the one in the
 * footer. A scanner issuing a `GET` against it gets nothing.
 */
export function unsubscribeHeaders(contactId: string): Record<string, string> {
  const query = new URLSearchParams({
    c: contactId,
    t: unsubscribeToken(contactId),
  });
  return {
    "List-Unsubscribe": `<${site.url}/api/unsubscribe?${query}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}
