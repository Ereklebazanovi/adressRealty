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
 * Kept because it is the only honest record of consent this system will ever
 * have. A year from now, "did this person actually ask us to write to them?"
 * is answered by this field and the note beside it, or it is not answered at
 * all.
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
  /** Lowercased and trimmed. Also the deduplication key. */
  email: string;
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
 * to produce: a bare column of addresses out of a spreadsheet, or
 * `email, name, locale` where the broker happens to know more. Commas, tabs
 * and semicolons all separate, because a paste from Excel brings tabs and a
 * paste from a note brings commas, and asking which is which is asking the
 * broker to do the computer's job.
 *
 * Order is significant only in that the address comes first. Everything after
 * it is optional, and a two-letter token anywhere after the address is read
 * as a language rather than a name — `murat@x.com, tr` means what it looks
 * like it means.
 */
export function parseContactList(
  input: string,
  source: ContactSource,
  /** Addresses already in the book, so a re-paste does not create doubles. */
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

      const email = normalizeEmail(parts[0] ?? "");
      if (!isEmailish(email)) return { ok: false, line, reason: "invalid" };
      if (seen.has(email)) return { ok: false, line, reason: "duplicate" };
      seen.add(email);

      let locale: Locale | null = null;
      const names: string[] = [];
      for (const part of parts.slice(1)) {
        const lowered = part.toLowerCase();
        if (!locale && isLocale(lowered)) locale = lowered;
        else names.push(part);
      }

      return {
        ok: true,
        contact: {
          email,
          name: text(names.join(" "), CONTACT_LIMITS.name),
          locale,
          source,
          note: null,
        },
      };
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

  const email = normalizeEmail(
    typeof raw.email === "string" ? raw.email : "",
  );
  if (!isEmailish(email)) {
    return { ok: false, error: "A valid email address is required." };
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
