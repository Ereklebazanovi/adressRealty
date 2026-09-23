import { isLocale, type Locale } from "./i18n";

/**
 * The contact book.
 *
 * Not an audience and not a mailing list, and the difference is the point.
 * These are people a broker has spoken to — in an Instagram message, a
 * WhatsApp thread, a form on the site — who are expecting to hear about
 * property in Georgia. Everything in this module is shaped to keep it that
 * way: there is no import from anywhere but a broker's own hands, no field
 * for a tag or a segment, and a hard ceiling on how many can be written to
 * at once.
 *
 * Nothing here imports Firebase. The panel and the route handler share these
 * types and this validation, so the two cannot disagree about what a contact
 * is.
 */

/**
 * Where the address came from.
 *
 * Kept so the office can trace where an address or number came from. A source
 * alone does not prove permission to send offers; a promoted form lead keeps
 * its recorded consent separately, while manual entries may need the note to
 * explain why the person expects a reply.
 */
export const CONTACT_SOURCES = [
  "instagram",
  "facebook",
  "whatsapp",
  "site_form",
  "manual",
  "import",
] as const;
export type ContactSource = (typeof CONTACT_SOURCES)[number];

export function isContactSource(value: unknown): value is ContactSource {
  return (
    typeof value === "string" &&
    (CONTACT_SOURCES as readonly string[]).includes(value)
  );
}

export type ContactInput = {
  /**
   * Lowercased and trimmed, or absent.
   *
   * Optional since WhatsApp became the agency's primary channel and this book
   * stopped being able to hold half the people in it. A contact needs *an*
   * identity, not this one specifically - see `hasIdentity`.
   */
  email: string | null;
  /**
   * Digits only, no `+`, or absent.
   *
   * Normalized where `LeadInput.phone` deliberately is not, and the reason is
   * the difference between the two: a lead's number is read by a broker, who
   * can tell what "0994..." was meant to be, while this one has to build a
   * `wa.me` URL, which cannot. So the field is an international number or it
   * is nothing, and the form says so.
   */
  phone: string | null;
  name: string | null;
  /**
   * Optional, deliberately.
   *
   * A broker pasting twenty addresses out of a chat should not have to stop
   * twenty times to decide a language they often do not know yet. The
   * decision is not skipped, it is moved: the send screen counts the contacts
   * missing one and asks once, for the whole group, at the moment it actually
   * matters.
   *
   * Silently defaulting was the alternative and is worse. A broker would
   * never learn that six Turkish investors had been written to in English.
   */
  locale: Locale | null;
  source: ContactSource;
  /** Free text: what they asked about, budget, which chat they came from. */
  note: string | null;
  /** Set only when a broker promotes a lead; manual contacts have no lead. */
  leadId?: string | null;
  /** The form's recorded answer, never inferred from an email address. */
  consent?: boolean | null;
};

export type ContactRecord = ContactInput & {
  /** Firestore document id. Random, never the address — see `unsubToken`. */
  id: string;
  createdAt: string;
  createdBy: string;
  /** Stamped by the batch sender, so the list shows who is being over-written to. */
  lastSentAt: string | null;
  /** Set once, never cleared by the panel. A person who leaves stays left. */
  unsubscribedAt: string | null;
  leadId: string | null;
  consent: boolean | null;
};

export const CONTACT_LIMITS = {
  email: 254,
  name: 120,
  note: 500,
} as const;

/**
 * The most a single dispatch may reach.
 *
 * Two reasons, and the second is the one that matters. Resend's free tier
 * allows 100 messages a day across the whole account, and the lead alerts
 * share that budget — a send that emptied it would take the enquiry
 * notifications down with it, which is the one thing on this site that must
 * never stop. And a ceiling low enough to be felt is what keeps this a way to
 * write to people individually rather than a way to run a campaign, which is
 * a different product with different obligations.
 */
export const MAX_BATCH = 50;

/** Shallow on purpose — see the same note on `/api/offers`. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmailish(value: string): boolean {
  return EMAIL.test(value) && value.length <= CONTACT_LIMITS.email;
}

/**
 * Everything a person can legitimately put between the digits of a number.
 *
 * Stripped rather than rejected: `+995 557 62 42 43`, `(995) 557-624243` and
 * `995.557.624243` are the same number written by three people, and a broker
 * pasting a column out of WhatsApp should not have to tidy it first.
 */
const PHONE_NOISE = /[\s+\-(). ]/g;

/** Digits only, the form `wa.me` wants. */
export function normalizePhone(value: string): string {
  return value.replace(PHONE_NOISE, "");
}

/**
 * A number somebody meant to type, in international form.
 *
 * Stricter than the lead endpoint's check, and deliberately so: a lead's
 * number is read by a person, while this one is pasted straight into a
 * `wa.me` URL. A number with no country code opens a chat with whoever holds
 * it in Georgia, which is a wrong conversation rather than a failed one.
 */
export function isPhoneish(value: string): boolean {
  const digits = normalizePhone(value);
  return /^\d{8,15}$/.test(digits);
}

/**
 * Whether there is anybody here to reach.
 *
 * The one invariant that replaced "email is required". A contact with neither
 * an address nor a number is a note, and the book is not for notes — the
 * `note` field is.
 */
export function hasIdentity(contact: {
  email: string | null;
  phone: string | null;
}): boolean {
  return Boolean(contact.email || contact.phone);
}

/**
 * The identities a contact occupies, for duplicate detection.
 *
 * Prefixed because the two namespaces must not collide, and returned as a
 * list because one contact can hold both: adding somebody by address when
 * their number is already in the book is the same duplicate as the other way
 * round, and neither is caught by comparing one field.
 */
export function contactKeys(contact: {
  email: string | null;
  phone: string | null;
}): string[] {
  const keys: string[] = [];
  if (contact.email) keys.push(`e:${contact.email}`);
  if (contact.phone) keys.push(`p:${contact.phone}`);
  return keys;
}

/** `wa.me`, for a contact the panel is about to write to by hand. */
export function contactWhatsappHref(phone: string, message?: string): string {
  const base = `https://wa.me/${phone}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/* ------------------------------ paste input ------------------------------ */

export type ParsedLine =
  | { ok: true; contact: ContactInput }
  | { ok: false; line: string; reason: "invalid" | "duplicate" };

/**
 * One pasted block into contacts.
 *
 * Accepts what a person actually has to hand rather than a format they have
 * to produce: a bare column of addresses out of a spreadsheet, a column of
 * numbers out of a WhatsApp export, or either of those with a name and a
 * language beside it. Commas, tabs and semicolons all separate, because a
 * paste from Excel brings tabs and a paste from a note brings commas, and
 * asking which is which is asking the broker to do the computer's job.
 *
 * **Order does not matter.** Each token is read for what it is rather than
 * for where it sits: the one containing an `@` is the address, the one that
 * is all digits once the brackets and spaces come off is the number, a
 * two-letter language code is the language, and whatever is left is the name.
 * So `murat@x.com, +995 555 12 34 56, Murat, tr` and
 * `+995 555 12 34 56, tr, Murat` both mean what they look like they mean.
 *
 * A line is valid when it yields an address *or* a number. That is the whole
 * change from the version that required an address: the agency's primary
 * channel is WhatsApp, and half the people it talks to have never given one.
 */
export function parseContactList(
  input: string,
  source: ContactSource,
  /**
   * Identities already in the book, so a re-paste does not create doubles.
   * Prefixed keys from `contactKeys` — an address and a number can each
   * duplicate independently.
   */
  existing: ReadonlySet<string> = new Set(),
): ParsedLine[] {
  const seen = new Set(existing);

  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line): ParsedLine => {
      const parts = line
        .split(/[,;\t]/)
        .map((part) => part.trim())
        .filter(Boolean);

      let email: string | null = null;
      let phone: string | null = null;
      let locale: Locale | null = null;
      const names: string[] = [];

      for (const part of parts) {
        const lowered = part.toLowerCase();

        // Tested before the phone check, because an address is the only token
        // that can contain digits and still not be a number.
        if (!email && part.includes("@")) {
          const candidate = normalizeEmail(part);
          if (isEmailish(candidate)) email = candidate;
          // A malformed address is not silently demoted to a name: the broker
          // would never find out. The line fails below on having no identity
          // unless a number saves it, and then the typo is visible in the row.
          continue;
        }
        if (!phone && isPhoneish(part)) {
          phone = normalizePhone(part);
          continue;
        }
        if (!locale && isLocale(lowered)) {
          locale = lowered;
          continue;
        }
        names.push(part);
      }

      const contact: ContactInput = {
        email,
        phone,
        name: text(names.join(" "), CONTACT_LIMITS.name),
        locale,
        source,
        note: null,
      };

      if (!hasIdentity(contact)) return { ok: false, line, reason: "invalid" };

      const keys = contactKeys(contact);
      if (keys.some((key) => seen.has(key))) {
        return { ok: false, line, reason: "duplicate" };
      }
      for (const key of keys) seen.add(key);

      return { ok: true, contact };
    });
}

/* ------------------------------- validation ------------------------------ */

export type ContactParse =
  | { ok: true; contact: ContactInput }
  | { ok: false; error: string };

/** Validate one contact, wherever it came from. */
export function parseContactInput(body: unknown): ContactParse {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Body must be a JSON object." };
  }
  const raw = body as Record<string, unknown>;

  const rawEmail = normalizeEmail(
    typeof raw.email === "string" ? raw.email : "",
  );
  const email = isEmailish(rawEmail) ? rawEmail : null;

  const rawPhone = typeof raw.phone === "string" ? raw.phone : "";
  const phone = isPhoneish(rawPhone) ? normalizePhone(rawPhone) : null;

  // Either one, and the message says so rather than naming the address: a
  // broker who typed a number and got "an email address is required" would
  // reasonably conclude the number field did not count.
  if (!hasIdentity({ email, phone })) {
    return {
      ok: false,
      error: "A contact needs an email address or a phone number.",
    };
  }

  if (!isContactSource(raw.source)) {
    return { ok: false, error: "source is not a known value." };
  }

  const locale =
    typeof raw.locale === "string" && isLocale(raw.locale) ? raw.locale : null;

  return {
    ok: true,
    contact: {
      email,
      phone,
      name: text(raw.name, CONTACT_LIMITS.name),
      locale,
      source: raw.source,
      note: text(raw.note, CONTACT_LIMITS.note),
    },
  };
}

/* ------------------------------- dispatch -------------------------------- */

/** What a contact resolves to once the send screen has filled the gaps. */
export type Recipient = {
  id: string;
  email: string;
  name: string | null;
  locale: Locale;
  unsubToken: string;
};

/**
 * Group a selection by language, for the summary above the send button.
 *
 * Returned as entries rather than a map so the caller renders them in a
 * stable order. `null` is its own bucket: those are the ones the broker is
 * about to be asked a single question about.
 */
export function countByLocale(
  contacts: readonly { locale: Locale | null }[],
): { locale: Locale | null; count: number }[] {
  const tally = new Map<Locale | null, number>();
  for (const contact of contacts) {
    tally.set(contact.locale, (tally.get(contact.locale) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([locale, count]) => ({ locale, count }))
    // Known languages first, largest group first; the unknowns last, where
    // the question about them is also asked.
    .sort((a, b) => {
      if (a.locale === null) return 1;
      if (b.locale === null) return -1;
      return b.count - a.count;
    });
}
