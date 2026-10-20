import { isLocale, pick, type Locale } from "./i18n";
import type { Project, UnitPlan } from "./data";

/**
 * The lead contract.
 *
 * Shared by the client hook that fires the beacon and the route handler that
 * stores it, so the two cannot disagree about the shape. Nothing here imports
 * Firebase — the browser bundle gets the types and the validator only.
 */

/**
 * How the visitor chose to make contact.
 *
 * WhatsApp, call and email are click-throughs: the visitor left for a chat,
 * dialler or mail client, and what is recorded is the intent. `navigation`
 * is a link-hub click, not a contact request. `form` is the
 * one that is different in kind — the visitor stayed, typed, and is waiting
 * for a call back. It is the only channel that carries a name and a number,
 * and the only one where failing to write the lead loses a conversation that
 * has no other copy.
 *
 * Any value added here must also be listed in `firestore.rules`.
 */
export const LEAD_CHANNELS = ["whatsapp", "call", "email", "form", "navigation"] as const;
export type LeadChannel = (typeof LEAD_CHANNELS)[number];

/** Where on the site the click happened. Answers "what is converting?". */
export const LEAD_PLACEMENTS = [
  "header",
  "project_card",
  "floor_plans",
  "enquiry_bar",
  "contact_section",
  "footer",
  "fab",
  /**
   * The 404 page.
   *
   * Kept separate rather than folded into `contact_section`, small as the
   * volume will be: a visitor who followed a dead link and wrote anyway is a
   * different story from one who read to the bottom of the page and wrote —
   * the first says a link the office is still circulating is broken, and that
   * is worth being able to see.
   *
   * This value must also be listed in `firestore.rules`, which validates the
   * same closed set on the public create.
   */
  "not_found",
  /**
   * The investment-tour booking form.
   *
   * Its own placement rather than `contact_section`, because it is a different
   * ask answered by a different person: this visitor is proposing to fly to
   * Georgia, and the office has to reserve dates and a car before it can
   * reply. A broker working the pipeline needs to see that in the row, not
   * discover it inside the message.
   *
   * This value must also be listed in `firestore.rules`, and those rules must
   * be *published* — the copy in this repository is not what evaluates. Until
   * it is, a tour booking is rejected with PERMISSION_DENIED.
   */
  "tour_booking",
  /**
   * A personal selection page, `/[locale]/s/{id}`.
   *
   * Every button on that page posts this, and the message says which one it
   * was - "this apartment interests me", "something similar", a question.
   * The lead's `path` carries the selection's id, so the broker can tell
   * whose selection it came from without a field of its own. Of all the
   * placements this one is the warmest: the visitor is a named client who
   * was sent the page and is answering it.
   *
   * Listed in `firestore.rules` too, and dead until that is published.
   */
  "selection",
  /**
   * The VIP page's form, in its two meanings (2026-09-27).
   *
   * Two placements rather than one with a flag, because they are two
   * different jobs for the office. `vip_request` is somebody asking what
   * membership is - a sales call. `vip_paid` is somebody saying they have
   * already transferred money - a bank statement to check and a personal
   * link to send, today. A broker has to tell them apart from the row and
   * the email subject alone, without opening the message. The name the
   * payer wrote in the transfer's purpose travels in `message`.
   *
   * Both in `firestore.rules`, and refused until that is published.
   */
  "vip_request",
  "vip_paid",
  /**
   * An apartment chosen on a project's availability board (2026-09-27). The
   * lead's `unit` names the apartment itself - its number and layout - not a
   * floor plan, so the broker can answer about that one door.
   *
   * Listed in `firestore.rules` too, and dead until that is published.
   */
  "availability",
  /** Social-bio hub. Internal and social clicks are navigation, not enquiries. */
  "links",
] as const;
export type LeadPlacement = (typeof LEAD_PLACEMENTS)[number];

/**
 * Pipeline state, in the order a lead moves through it.
 *
 * The endpoint only ever writes `new`; everything after that is a broker
 * moving the lead along in the panel. The array order is the display order,
 * so the filter row and the status menu read as a funnel rather than as an
 * alphabetical list.
 */
export const LEAD_STATUSES = [
  "new",
  "contacted",
  "meeting",
  "won",
  "lost",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/*
 * The three answers a form visitor may give about themselves.
 *
 * Asked for on 2026-09-26: how the office should reply, what the apartment is
 * for, and roughly how much. All three are optional and none is pre-selected.
 * The form's whole argument is that it requires two things, and a default the
 * visitor never touched would be worse than a gap - a broker would open
 * WhatsApp for an Israeli investor who only uses Viber, because the record
 * said so and nobody had said so.
 *
 * Stored as their own fields rather than folded into `message`, the call the
 * tour form once made the other way. Folded, they would be a sentence in the
 * visitor's language that no column can sort; as fields they read in Georgian
 * in the panel, the email and the spreadsheet, and "every lead over $1M" is a
 * filter rather than a search.
 *
 * Each list is mirrored in `firestore.rules`, like the channels above, and a
 * value added here is dead until the rules are published.
 */

/**
 * How the visitor wants to be answered.
 *
 * Not `channel`: that is how the lead *arrived*, and on a form it is always
 * `form`. This is how the office should *reply*. Viber is here for the Israeli
 * buyers, who are on it rather than on WhatsApp.
 */
export const LEAD_PREFERRED_CHANNELS = [
  "call",
  "whatsapp",
  "viber",
  "telegram",
] as const;
export type LeadPreferredChannel = (typeof LEAD_PREFERRED_CHANNELS)[number];

export const LEAD_PURPOSES = ["residence", "investment"] as const;
export type LeadPurpose = (typeof LEAD_PURPOSES)[number];

/**
 * Budget bands, in US dollars, in ascending order - the display order too.
 *
 * Bands rather than a number: nobody types their budget into a stranger's
 * form, and five taps say enough for a broker to choose which projects to
 * open the call with. The top two exist because the VIP buyers are spending
 * in millions and must not be filed under "over $250K".
 */
export const LEAD_BUDGETS = [
  "under_100k",
  "100k_250k",
  "250k_1m",
  "1m_5m",
  "over_5m",
] as const;
export type LeadBudget = (typeof LEAD_BUDGETS)[number];

/**
 * A link that opens a chat with this number in Viber or Telegram.
 *
 * Built from digits only, with the `+` both apps want in front. Viber's is an
 * app link (`viber://`) and does nothing on a machine without Viber, which is
 * why the panel only offers it to a visitor who asked for Viber. Telegram's
 * `t.me/+…` opens the account behind a number unless that person has hidden
 * it from strangers. Then the broker falls back to the number, which is
 * always on the row beside it.
 *
 * Null for a number too short to be one - see `MIN_PHONE_DIGITS`.
 */
export function messengerHref(
  app: "viber" | "telegram",
  phone: string,
): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < MIN_PHONE_DIGITS) return null;
  return app === "viber"
    ? `viber://chat?number=%2B${digits}`
    : `https://t.me/+${digits}`;
}

export function isLeadStatus(value: unknown): value is LeadStatus {
  return (
    typeof value === "string" &&
    (LEAD_STATUSES as readonly string[]).includes(value)
  );
}

/** The project the visitor was looking at, flattened for the leads table. */
export type LeadProject = {
  slug: string;
  name: string;
  /**
   * Where the project is, as plain text in the visitor's own language.
   *
   * A string rather than a key, because a location is a string now — and one
   * already resolved rather than a five-language map, because the broker
   * reading the pipeline needs one word in the cell, not a document.
   */
  location: string;
};

/**
 * The floor plan selected at the moment of the click.
 *
 * `name` is what the broker sees in the pipeline, resolved for the visitor's
 * language: it used to be one of five typology keys and is now whatever the
 * apartment is actually called. Leads recorded before that change hold the
 * old `type` key instead — `leadUnit` below reads either.
 */
export type LeadUnit = {
  name: string;
  areaSqm: number;
  priceFromUsd: number;
};

/** What the browser sends to `/api/leads`. */
export type LeadInput = {
  channel: LeadChannel;
  placement: LeadPlacement;
  locale: Locale;
  /** Localized page path, e.g. `/az/projects/next-address-batumi`. */
  path: string;
  project?: LeadProject | null;
  unit?: LeadUnit | null;
  /**
   * For a click-through, the prefilled WhatsApp text handed to wa.me. For a
   * `form` lead, what the visitor actually typed. One field rather than two,
   * because the broker reads it for the same reason either way.
   */
  message?: string | null;
  /** `form` only — nobody types a name to open WhatsApp. */
  name?: string | null;
  /**
   * `form` only. Digits, including the country code, no `+`.
   *
   * This used to be stored exactly as typed, on the argument that a broker
   * reading "0994…" could tell what was meant where a parser would have to
   * guess. That was true and it was solving the wrong problem: the forms took
   * free text, so most numbers arrived *without* a country at all - an
   * investor in Baku types the nine digits that are their whole number at
   * home - and nine digits cannot be dialled, opened in WhatsApp, or asked
   * about, because the visitor has gone.
   *
   * So the country is picked on the form rather than inferred here, and what
   * arrives is complete. Nothing guesses: the visitor said which country, and
   * `lib/phone.ts` only checked the length against it.
   *
   * The endpoint still accepts whatever it is sent - a lead is never refused
   * over its formatting - so rows written before this, and any client that
   * posts its own shape, remain readable.
   */
  phone?: string | null;
  /**
   * `form` only, and optional where the phone is not.
   *
   * The phone is what this audience answers on, so requiring an address would
   * cost enquiries to collect something the office may never use. What it
   * buys when a visitor does give it is the one thing the contact book cannot
   * manufacture: an address that arrived with its own consent, its own name,
   * and - because a lead already records which language the site was read in
   * - the language to write back in. A broker adds it to `contacts` from the
   * leads table in one click, with every field already filled.
   *
   * Lowercased on the way in, because it is matched against the contact book.
   */
  email?: string | null;
  /**
   * Whether the visitor ticked "you may write to me about projects".
   *
   * Recorded rather than assumed, and separate from `email` rather than
   * implied by it: somebody who gives an address so a broker can send them
   * one floor plan has not agreed to be on a list. This flag is the
   * difference between correspondence and marketing, and it is the only
   * evidence the agency will have of which one it was.
   */
  consent?: boolean;
  /**
   * `form` only, and each one optional - see `LEAD_PREFERRED_CHANNELS`.
   * Absent means the visitor did not choose, never a default: with no
   * `preferredChannel` the office calls, which is what the form promised.
   */
  preferredChannel?: LeadPreferredChannel;
  purpose?: LeadPurpose;
  budget?: LeadBudget;
  /**
   * The tour package a booking asked for (2026-09-27), as it was named at
   * that moment - in Georgian, the office's language, whatever the visitor
   * read. The id finds the package; the name keeps the row legible after
   * the package is renamed or deleted.
   */
  tourPackage?: LeadTourPackage;
  /**
   * The broker the visitor asked to hear from (2026-09-27), optional. Id and
   * name at the moment of asking, so the row still reads after the broker
   * leaves - the same reasoning as `tourPackage`.
   */
  broker?: LeadBroker;
};

export type LeadBroker = { id: string; name: string };

export type LeadTourPackage = { id: string; name: string };

/** What the endpoint stores. Server-owned fields are not accepted from input. */
export type LeadRecord = LeadInput & {
  status: LeadStatus;
  /**
   * ISO 8601. In Firestore the field is a real `Timestamp` written with
   * `serverTimestamp()`; this is the shape it takes once serialized for the
   * admin panel, so the two never differ by the visitor's clock.
   */
  createdAt: string;
  /**
   * When a broker last moved the lead. Absent on a lead nobody has touched,
   * which is what distinguishes "never worked" from "set back to new".
   */
  statusChangedAt?: string;
  /** Derived server-side from request headers, never sent by the client. */
  context: {
    country: string | null;
    referer: string | null;
    userAgent: string | null;
  };
};

/* ------------------------------ validation ------------------------------- */

/**
 * Caps rather than schemas.
 *
 * A lead is a record of what a visitor clicked, so the boundary is strict
 * about the closed sets it owns (channel, placement, locale) and merely
 * sane about the descriptive fields. A location the office has never sold in
 * before should never silently stop leads from being recorded.
 */
const LIMITS = {
  path: 512,
  name: 200,
  slug: 200,
  message: 2000,
  person: 120,
  phone: 40,
  email: 254,
} as const;

/**
 * Enough digits to be a phone number somebody meant to type.
 *
 * Not a format check. The audience spans Azerbaijani, Turkish, Georgian and
 * Russian numbering, written with or without a country code, with spaces,
 * dashes or brackets — a regex strict enough to be worth having would reject
 * real numbers, and a rejected number is a lost client. This only catches the
 * empty and the obviously unfinished.
 */
const MIN_PHONE_DIGITS = 6;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/** A finite, non-negative number — Firestore rejects NaN and Infinity. */
function amount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.round(value);
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function leadProject(value: unknown): LeadProject | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const slug = text(raw.slug, LIMITS.slug);
  const name = text(raw.name, LIMITS.name);
  if (!slug || !name) return null;
  // `city` is the field name leads carried before locations became free
  // text. Read as a fallback so an old row still names a place in the panel.
  return {
    slug,
    name,
    location: text(raw.location, LIMITS.name) ?? text(raw.city, LIMITS.name) ?? "",
  };
}

function leadUnit(value: unknown): LeadUnit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  // `type` is the legacy field: a key such as "oneBed", which the panel
  // translates back into "1+1" rather than showing raw.
  const name = text(raw.name, LIMITS.name) ?? text(raw.type, LIMITS.name);
  const areaSqm = amount(raw.areaSqm);
  const priceFromUsd = amount(raw.priceFromUsd);
  if (!name || areaSqm === null || priceFromUsd === null) return null;
  return { name, areaSqm, priceFromUsd };
}

/** Dropped, never refused, when it does not parse - like the answers above. */
function leadTourPackage(value: unknown): LeadTourPackage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === "string" && /^[A-Za-z0-9]{1,40}$/.test(raw.id) ? raw.id : null;
  const name = text(raw.name, 120);
  return id && name ? { id, name } : null;
}

/** Dropped, never refused, when it does not parse. */
function leadBroker(value: unknown): LeadBroker | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === "string" && /^[A-Za-z0-9]{1,40}$/.test(raw.id) ? raw.id : null;
  const name = text(raw.name, 80);
  return id && name ? { id, name } : null;
}

export type ParseResult =
  | { ok: true; lead: LeadInput }
  | { ok: false; error: string };

/** Parse an untrusted request body into a `LeadInput`. */
export function parseLeadInput(body: unknown): ParseResult {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Body must be a JSON object." };
  }
  const raw = body as Record<string, unknown>;

  const channel = oneOf(raw.channel, LEAD_CHANNELS);
  if (!channel) {
    return { ok: false, error: `channel must be one of ${LEAD_CHANNELS.join(", ")}.` };
  }

  const placement = oneOf(raw.placement, LEAD_PLACEMENTS);
  if (!placement) {
    return {
      ok: false,
      error: `placement must be one of ${LEAD_PLACEMENTS.join(", ")}.`,
    };
  }

  if (typeof raw.locale !== "string" || !isLocale(raw.locale)) {
    return { ok: false, error: "locale is not a supported language." };
  }

  const name = text(raw.name, LIMITS.person);
  const phone = text(raw.phone, LIMITS.phone);

  /*
   * Shallow, and never a reason to reject the lead.
   *
   * A visitor who mistypes their address has still given a name and a working
   * number, which is what the broker actually calls. Dropping a malformed
   * address costs nothing; refusing the enquiry over it would cost a client.
   */
  const typed = text(raw.email, LIMITS.email);
  const email =
    typed && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(typed)
      ? typed.toLowerCase()
      : null;

  // Only meaningful alongside an address: a tick with nowhere to write to is
  // not consent to anything.
  const consent = email !== null && raw.consent === true;

  /*
   * Dropped when unrecognised, never a reason to refuse the lead - unlike
   * `channel` and `placement` above. Those say what the record *is*; these
   * are extra detail about a person who has already given a name and a
   * number, and a stale page posting last month's budget band must not cost
   * the office the call.
   */
  const preferredChannel = oneOf(raw.preferredChannel, LEAD_PREFERRED_CHANNELS);
  const purpose = oneOf(raw.purpose, LEAD_PURPOSES);
  const budget = oneOf(raw.budget, LEAD_BUDGETS);
  const tourPackage = leadTourPackage(raw.tourPackage);
  const broker = leadBroker(raw.broker);

  /*
   * A form lead without a name and a number is not a lead.
   *
   * Checked here rather than only in the form, because the form is the one
   * place a visitor waits for an answer: they are told it was sent, and a
   * record with nobody to call would make that a lie. The click-through
   * channels are exempt — nobody types a name to open WhatsApp.
   */
  if (channel === "form") {
    // A VIP request needs only the number: Gubi asked for the ad's landing
    // form to be just that (2026-10-20); the office asks the name on the call.
    if (!name && placement !== "vip_request") {
      return { ok: false, error: "name is required for a form enquiry." };
    }
    if (!phone || (phone.match(/\d/g)?.length ?? 0) < MIN_PHONE_DIGITS) {
      return { ok: false, error: "phone is required for a form enquiry." };
    }
  }

  return {
    ok: true,
    lead: {
      channel,
      placement,
      locale: raw.locale,
      path: text(raw.path, LIMITS.path) ?? "/",
      project: leadProject(raw.project),
      unit: leadUnit(raw.unit),
      message: text(raw.message, LIMITS.message),
      /*
       * Omitted rather than written as null, and this is a deployment rule
       * before it is a style one.
       *
       * The security rules gate a public create with `keys().hasOnly([…])`,
       * which is evaluated against whatever is *published* — not against the
       * copy in this repository. Sending `name: null` on every lead would add
       * two keys to every document, so the moment this code deployed, every
       * click-through lead would be rejected too, until somebody opened the
       * Firebase console. Measured: it returned PERMISSION_DENIED for a plain
       * WhatsApp lead.
       *
       * Omitting them keeps a click-through document byte-identical to the
       * shape already published, so the only thing waiting on the console is
       * the new form.
       */
      ...(name ? { name } : {}),
      ...(phone ? { phone } : {}),
      // Omitted rather than written as null or false, for the same reason as
      // `name` and `phone` above: a click-through document must keep the exact
      // shape the published ruleset already accepts.
      ...(email ? { email } : {}),
      ...(consent ? { consent } : {}),
      // Omitted when not chosen, for the same reason again: every document
      // that does not carry them keeps a shape the published rules accept.
      ...(preferredChannel ? { preferredChannel } : {}),
      ...(purpose ? { purpose } : {}),
      ...(budget ? { budget } : {}),
      ...(tourPackage ? { tourPackage } : {}),
      ...(broker ? { broker } : {}),
    },
  };
}

/* ------------------------------- adapters -------------------------------- */

/**
 * Narrow a `Project` down to what the leads table shows.
 *
 * `district` and `about` are localized objects and the gallery is a list of
 * URLs — none of it belongs in a lead row, which only needs to identify the
 * project a broker is about to call about.
 *
 * The locale is the visitor's, and it is what resolves the location and the
 * apartment name. A lead is a record of what somebody was looking at, so it
 * stores the words that were on their screen.
 */
export function leadProjectOf(project: Project, locale: Locale): LeadProject {
  return {
    slug: project.slug,
    name: project.name,
    location: pick(project.location, locale),
  };
}

export function leadUnitOf(plan: UnitPlan, locale: Locale): LeadUnit {
  return {
    name: pick(plan.name, locale),
    areaSqm: plan.areaSqm,
    priceFromUsd: plan.priceFromUsd,
  };
}
