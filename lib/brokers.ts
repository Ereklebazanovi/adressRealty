import { sourceLocale, type Localized } from "./i18n";
import { parseLocalizedText } from "./pages";

/**
 * The agency's brokers - `brokers/{id}`, edited in the panel (2026-09-27).
 *
 * A broker is a face and a name for the visitor to trust, attached to the
 * projects they sell or to all of them. The project page shows its brokers
 * beside the call-back form, and the form lets the visitor say who they want
 * to hear from - optional, and only offered while there is somebody to pick.
 *
 * No phone or email per broker. Every contact route on the site stays the
 * office's, which is how the office sees every enquiry; the chosen broker
 * travels on the lead so the right person makes the call.
 */

export type Broker = {
  id: string;
  /** A person's name in each script - "გიორგი", "Giorgi", "Георгий". */
  name: Localized;
  role: Localized;
  /** A Cloudinary URL, or empty for none. */
  photo: string;
  /** The languages the broker speaks - see `BROKER_LANGUAGES`. */
  languages: BrokerLanguage[];
  /** On every project when true; otherwise only on `projects`. */
  allProjects: boolean;
  /** Project slugs. Ignored while `allProjects` is set. */
  projects: string[];
  order: number;
  active: boolean;
};

/**
 * Languages a broker can list. Wider than the site's five: the office talks
 * to Israeli buyers in Hebrew and to others in languages the site is not in,
 * and a visitor choosing whom to hear from is choosing a language first.
 * Named in their own words, so a buyer finds theirs without reading ours.
 */
export const BROKER_LANGUAGES = {
  ka: "ქართული",
  en: "English",
  ru: "Русский",
  az: "Azərbaycan",
  tr: "Türkçe",
  he: "עברית",
  uk: "Українська",
  ar: "العربية",
  de: "Deutsch",
  fr: "Français",
} as const;
export type BrokerLanguage = keyof typeof BROKER_LANGUAGES;

export const BROKER_ID_PATTERN = /^[A-Za-z0-9]{1,40}$/;

export const BROKER_LIMITS = { name: 80, role: 80, photo: 500, projects: 100 } as const;

const EMPTY: Localized = { az: "", tr: "", en: "", ka: "", ru: "" };

/** A photograph the site will actually load: the upload host, over https. */
function photoOf(value: unknown): string {
  if (typeof value !== "string") return "";
  return /^https:\/\/res\.cloudinary\.com\/[^\s]+\/image\/upload\//.test(value)
    ? value.slice(0, BROKER_LIMITS.photo)
    : "";
}

/** One stored broker, or `null` without a name in the source language. */
export function parseBroker(id: string, data: unknown): Broker | null {
  if (!BROKER_ID_PATTERN.test(id)) return null;
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const name = parseLocalizedText(raw.name, EMPTY, BROKER_LIMITS.name);
  if (!name[sourceLocale]) return null;

  const languages = (Array.isArray(raw.languages) ? raw.languages : []).filter(
    (code): code is BrokerLanguage =>
      typeof code === "string" && Object.hasOwn(BROKER_LANGUAGES, code),
  );
  const projects = (Array.isArray(raw.projects) ? raw.projects : [])
    .filter((slug): slug is string => typeof slug === "string" && slug.length > 0 && slug.length <= 80)
    .slice(0, BROKER_LIMITS.projects);

  return {
    id,
    name,
    role: parseLocalizedText(raw.role, EMPTY, BROKER_LIMITS.role),
    photo: photoOf(raw.photo),
    languages: [...new Set(languages)],
    allProjects: raw.allProjects === true,
    projects: [...new Set(projects)],
    order: typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : 0,
    active: raw.active === true,
  };
}

/** The active brokers, in the panel's order. */
export function visibleBrokers(brokers: readonly Broker[]): Broker[] {
  return brokers
    .filter((broker) => broker.active)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * The brokers a project page shows: those attached to it by name first, then
 * those who cover every project - the specialist before the generalist, since
 * the attachment is the office saying who knows this building best.
 */
export function brokersFor(slug: string, brokers: readonly Broker[]): Broker[] {
  const active = visibleBrokers(brokers);
  return [
    ...active.filter((broker) => !broker.allProjects && broker.projects.includes(slug)),
    ...active.filter((broker) => broker.allProjects),
  ];
}
