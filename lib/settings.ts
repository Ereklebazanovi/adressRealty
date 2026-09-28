/**
 * Site settings — the handful of values the client changes without a deploy.
 *
 * Deliberately small. This is not a CMS: it holds the things that go stale on
 * their own (the lari rate) or that an office changes without telling anyone
 * (the phone number). Copy, projects and prices stay in the repo, where they
 * are reviewable.
 *
 * Nothing here imports Firebase. The shape and its defaults are shared by the
 * public site, which reads them, and the admin panel, which writes them.
 */

export type SiteSettings = {
  /**
   * USD -> GEL, for the secondary price line only. Every price on the site is
   * quoted in dollars; the lari figure is an estimate and is labelled "≈".
   *
   * The fallback, since 2026-09-25. The site prints the National Bank's rate
   * (`lib/fx.ts`) and uses this one only when NBG does not answer, so it no
   * longer has to be kept current by hand - just kept sane.
   */
  usdToGel: number;
  /** Digits only, no `+`. Used for `tel:` and `wa.me`. */
  phoneE164: string;
  /** The short form printed on buttons, e.g. "501 000 466". */
  phoneDisplay: string;
  /** The full international form, for the footer. */
  phoneIntl: string;
  /**
   * A second sales line, printed in the footer under the first. Optional: an
   * office back to one number clears it and the row disappears.
   *
   * One field rather than the three the main number needs, because it is only
   * ever printed in full — the `tel:` href comes from the same digits.
   */
  phoneAltIntl: string;
  /** Separate from the phone: the WhatsApp line is not always the office line. */
  whatsappE164: string;
  email: string;
  /** Social links on the noindex /links hub. Empty means hidden. */
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  linkedinUrl: string;
};

/**
 * What the site shows when Firestore has nothing to say.
 *
 * These are the values the client signed off, so an empty database, a failed
 * request or a missing config all degrade to a correct-looking site rather
 * than to blank phone numbers. Every read path falls back here.
 */
export const DEFAULT_SETTINGS: SiteSettings = {
  usdToGel: 2.7,
  phoneE164: "995501000466",
  phoneDisplay: "501 000 466",
  phoneIntl: "+995 501 00 04 66",
  phoneAltIntl: "+995 592 00 04 66",
  /**
   * The office line, and it stays that way.
   *
   * A tester's number was once put here instead, which looked harmless
   * because `settings/site` overrides it. It is not. This value is what the
   * whole site falls back to whenever the stored document cannot supply one -
   * a failed read, an unconfigured deployment, a field never saved, and
   * `/admin/reset`, which deletes the document outright and so hands every
   * field back to this file at once.
   *
   * Test a WhatsApp destination from the settings panel, where one button
   * puts it back and where the field says which of the two it is showing.
   */
  whatsappE164: "995501000466",
  email: "info@adressrealty.com",
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  youtubeUrl: "",
  linkedinUrl: "",
};

/** The single document holding all of it: `settings/site`. */
export const SETTINGS_DOC = "site";

/* ------------------------------- parsing --------------------------------- */

/** A rate outside this range is a typo, not a market move. */
const RATE_MIN = 0.5;
const RATE_MAX = 20;

/** Digits only, and long enough to be a real number. */
const E164 = /^\d{8,15}$/;

function text(value: unknown, fallback: string, max = 120): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

function e164(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  // Tolerate what a person actually types: +995 501 00 04 66, dashes, spaces.
  const digits = value.replace(/\D/g, "");
  return E164.test(digits) ? digits : fallback;
}

/**
 * Like `text`, but an empty string is an answer rather than a gap.
 *
 * The second phone line is allowed not to exist, so clearing it in the panel
 * has to persist — `text` would read the blank as "nothing saved" and hand
 * back the default on the next read.
 */
function optionalText(value: unknown, fallback: string, max = 120): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, max);
}

function rate(value: unknown, fallback: number): number {
  const parsed = typeof value === "string" ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) return fallback;
  if (parsed < RATE_MIN || parsed > RATE_MAX) return fallback;
  // Four decimals is more precision than a display-only estimate can use.
  return Math.round(parsed * 10_000) / 10_000;
}

function email(value: unknown, fallback: string): string {
  const candidate = text(value, "", 160);
  // Not a validator — just enough to keep a broken `mailto:` off the page.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate) ? candidate : fallback;
}

/** A broker's social URL is public copy, never executable input. */
function socialUrl(value: unknown, hosts: readonly string[]): string {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" || url.username || url.password || url.port ||
      value.length > 400 ||
      !hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))
    ) return "";
    return url.toString();
  } catch {
    return "";
  }
}

/**
 * Read an untrusted object into settings, field by field, over the defaults.
 *
 * Per-field rather than all-or-nothing: one bad phone number should not throw
 * away a perfectly good exchange rate saved beside it.
 */
export function parseSettings(raw: unknown): SiteSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_SETTINGS;
  const d = raw as Record<string, unknown>;

  return {
    usdToGel: rate(d.usdToGel, DEFAULT_SETTINGS.usdToGel),
    phoneE164: e164(d.phoneE164, DEFAULT_SETTINGS.phoneE164),
    phoneDisplay: text(d.phoneDisplay, DEFAULT_SETTINGS.phoneDisplay, 40),
    phoneIntl: text(d.phoneIntl, DEFAULT_SETTINGS.phoneIntl, 40),
    phoneAltIntl: optionalText(d.phoneAltIntl, DEFAULT_SETTINGS.phoneAltIntl, 40),
    whatsappE164: e164(d.whatsappE164, DEFAULT_SETTINGS.whatsappE164),
    email: email(d.email, DEFAULT_SETTINGS.email),
    instagramUrl: socialUrl(d.instagramUrl, ["instagram.com"]),
    facebookUrl: socialUrl(d.facebookUrl, ["facebook.com", "fb.com"]),
    tiktokUrl: socialUrl(d.tiktokUrl, ["tiktok.com"]),
    youtubeUrl: socialUrl(d.youtubeUrl, ["youtube.com", "youtu.be"]),
    linkedinUrl: socialUrl(d.linkedinUrl, ["linkedin.com"]),
  };
}

/** True when a form's values would change nothing — used to disable Save. */
export function sameSettings(a: SiteSettings, b: SiteSettings) {
  return (
    a.usdToGel === b.usdToGel &&
    a.phoneE164 === b.phoneE164 &&
    a.phoneDisplay === b.phoneDisplay &&
    a.phoneIntl === b.phoneIntl &&
    a.phoneAltIntl === b.phoneAltIntl &&
    a.whatsappE164 === b.whatsappE164 &&
    a.email === b.email &&
    a.instagramUrl === b.instagramUrl &&
    a.facebookUrl === b.facebookUrl &&
    a.tiktokUrl === b.tiktokUrl &&
    a.youtubeUrl === b.youtubeUrl &&
    a.linkedinUrl === b.linkedinUrl
  );
}

/* ------------------------------- derived --------------------------------- */

export function telHref(settings: SiteSettings) {
  return `tel:+${settings.phoneE164}`;
}

/**
 * The second line's `tel:`, or null when there is no second line.
 *
 * Taken from the digits of the printed form so the two can never disagree.
 */
export function telAltHref(settings: SiteSettings) {
  const digits = settings.phoneAltIntl.replace(/\D/g, "");
  return digits ? `tel:+${digits}` : null;
}

export function mailtoHref(settings: SiteSettings) {
  return `mailto:${settings.email}`;
}

/** wa.me link carrying a message already written in the visitor's language. */
export function whatsappHref(settings: SiteSettings, message?: string) {
  const base = `https://wa.me/${settings.whatsappE164}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * The lari figure beside a dollar price.
 *
 * Rounded to the nearest hundred on purpose: at a live rate, 89 000 × 2.7135
 * is 241 501.5, and printing "₾241,502" claims a precision an estimate does
 * not have. "≈ ₾241,500" reads as what it is.
 */
export function gelFromUsd(usd: number, usdToGel: number) {
  return Math.round((usd * usdToGel) / 100) * 100;
}
