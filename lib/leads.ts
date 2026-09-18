import { isLocale, type Locale } from "./i18n";
import type { City, Project, UnitPlan } from "./data";

/**
 * The lead contract.
 *
 * Shared by the client hook that fires the beacon and the route handler that
 * stores it, so the two cannot disagree about the shape. Nothing here imports
 * Firebase — the browser bundle gets the types and the validator only.
 */

/** How the visitor chose to make contact. */
export const LEAD_CHANNELS = ["whatsapp", "call", "email"] as const;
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
  city: City | string;
};

/** The floor plan selected at the moment of the click. */
export type LeadUnit = {
  type: string;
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
  /** The prefilled WhatsApp text actually handed to wa.me, if any. */
  message?: string | null;
};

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
 * sane about the descriptive fields. Adding a sixth city should never
 * silently stop leads from being recorded.
 */
const LIMITS = { path: 512, name: 200, slug: 200, message: 2000 } as const;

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
  return { slug, name, city: text(raw.city, LIMITS.name) ?? "" };
}

function leadUnit(value: unknown): LeadUnit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const type = text(raw.type, LIMITS.name);
  const areaSqm = amount(raw.areaSqm);
  const priceFromUsd = amount(raw.priceFromUsd);
  if (!type || areaSqm === null || priceFromUsd === null) return null;
  return { type, areaSqm, priceFromUsd };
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
 */
export function leadProjectOf(project: Project): LeadProject {
  return { slug: project.slug, name: project.name, city: project.city };
}

export function leadUnitOf(plan: UnitPlan): LeadUnit {
  return {
    type: plan.type,
    areaSqm: plan.areaSqm,
    priceFromUsd: plan.priceFromUsd,
  };
}
