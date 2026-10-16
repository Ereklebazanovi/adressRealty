import {
  amenityLabels,
  imageKindLabels,
  legacyCityLabels,
  legacyUnitTypeLabels,
  planBadgeLabels,
  statusLabels,
  type Amenity,
  type GalleryImage,
  type Handover,
  type ImageKind,
  type LayoutImage,
  type Parking,
  type MotionClip,
  type ProjectMotion,
  type PlanBadge,
  type Project,
  type ProjectStatus,
  type UnitPlan,
  type Visibility,
} from "./data";
import { locales, localeMeta, sourceLocale, type Localized } from "./i18n";
import { parseLayoutImages } from "./layout-images";

/**
 * Projects as they are stored in Firestore.
 *
 * Not the same shape as `Project`, and deliberately so: two of that type's
 * fields are facts about the floor plans rather than independent values, and
 * storing them would mean a broker could save a project whose headline price
 * disagrees with its own cheapest unit. They are derived in `toProject`
 * instead — verified against every project in `lib/data.ts` before the split.
 *
 * `pricePerSqmUsd` is *not* derived. It reads like it should be, but the
 * repo's figures run 1290–2350 while priceUsd/minArea runs 1793–3088: it is a
 * market rate for the building, not this unit's arithmetic.
 */
export type ProjectDoc = {
  /** Also the document id, and the URL segment. Immutable after creation. */
  slug: string;
  /**
   * Display order on the showcase grid, ascending.
   *
   * Curation is the agency's job, so it is a stored number rather than a
   * side effect of when a project was edited. Seeded in steps of ten, so a
   * project can be moved between two others by typing a number between them
   * instead of renumbering the portfolio.
   */
  order: number;
  /** Brand names stay in Latin script across every locale. */
  name: string;
  developer: string;
  status: ProjectStatus;
  /** `null` means the building is already delivered. */
  handover: Handover;
  floors: number;
  image: string;
  pricePerSqmUsd: number;
  /** Hide every visitor-facing price without erasing the office's figures. */
  pricesHidden: boolean;
  /**
   * What the location map searches for: coordinates, a street address or a
   * Plus Code, as typed into Google Maps. Empty means "use the district",
   * which is what every project starts as.
   */
  mapQuery: string;
  /** A display string, so it always reads as an estimate. */
  roi: string;
  amenities: Amenity[];
  gallery: GalleryImage[];
  plans: UnitPlan[];
  /**
   * The city, town or resort, in five languages.
   *
   * Where a `city: City` key used to be. The site's location filter is built
   * from whatever values the published projects carry, so putting a project
   * in Telavi is typing "Telavi" here — there is no list to add it to first.
   */
  location: Localized;
  district: Localized;
  imageAlt: Localized;
  about: Localized;
  highlight: Localized;
  /** Public, or kept off every list on the site. See `Visibility`. */
  visibility: Visibility;
  /** Static public media, deliberately absent on VIP projects. */
  motion: ProjectMotion | null;
  /** Drawings per apartment area or number - see `LayoutImage` in data.ts. */
  layoutImages: LayoutImage[];
  /** `null` when the project sells no parking, or nobody has said. */
  parking: Parking | null;
};

/**
 * The translatable fields, in the order the editor shows them.
 *
 * `location` leads because it is the one a project cannot be found without:
 * an untranslated district is a line of text a visitor skims past, an
 * untranslated location is a project missing from the filter they are using.
 */
export const LOCALIZED_FIELDS = [
  "location",
  "district",
  "highlight",
  "about",
  "imageAlt",
] as const;

export type LocalizedField = (typeof LOCALIZED_FIELDS)[number];

/**
 * What each translatable field is called where a broker reads about it.
 *
 * Here rather than in the panel's copy file because `projectProblems` is what
 * writes the line they actually see, and five identical "Azerbaijani text is
 * required" bullets told them nothing about which five fields were meant -
 * which is exactly how the first real project got stuck on this screen.
 */
export const LOCALIZED_FIELD_LABELS: Record<LocalizedField, string> = {
  location: "ლოკაცია",
  district: "უბანი",
  highlight: "მოკლე აღწერა",
  about: "პროექტის შესახებ",
  imageAlt: "სურათის alt-ტექსტი",
};

/* ----------------------------- option lists ------------------------------ */

/**
 * Every valid value for each closed set, taken from the label records.
 *
 * Derived rather than written out: the records are `Record<Amenity, …>`, so
 * the compiler already forces them to be exhaustive, and reading their keys
 * means a new amenity appears in the editor the moment it exists. A hand-kept
 * array beside them would be one more thing to forget.
 */
const keysOf = <K extends string>(record: Record<K, unknown>) =>
  Object.keys(record) as K[];

export const ALL_STATUSES = keysOf(statusLabels);
export const ALL_AMENITIES = keysOf(amenityLabels);
export const ALL_IMAGE_KINDS = keysOf(imageKindLabels);
export const ALL_PLAN_BADGES = keysOf(planBadgeLabels);

/* -------------------------------- parsing -------------------------------- */

const LIMITS = {
  slug: 80,
  name: 120,
  developer: 120,
  url: 600,
  roi: 40,
  mapQuery: 200,
  short: 400,
  long: 4000,
} as const;

function str(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

function int(value: unknown, fallback: number, min = 0, max = 1_000_000_000) {
  const parsed = typeof value === "string" ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) return fallback;
  const rounded = Math.round(parsed);
  return rounded < min || rounded > max ? fallback : rounded;
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/**
 * Keep only known members, without duplicates, **in the stored order**.
 *
 * The order is content, not noise: the amenity grid renders this array as it
 * comes, so "garden, parking, security" leads a villa listing with its garden
 * while the canonical order would lead with the pool. Sorting into a fixed
 * order here silently restyled five of the six repo projects — which is how
 * this was caught.
 */
function subsetOf<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  const known = new Set<string>(allowed);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    if (!known.has(entry) || seen.has(entry)) continue;
    seen.add(entry);
    out.push(entry as T);
  }
  return out;
}

/**
 * Normalise a stored map into a full `Localized`.
 *
 * Gaps become `""` rather than being left absent, because `pick()` treats an
 * empty string as missing and walks the fallback chain — so a project saved
 * with Azerbaijani only still renders in Russian, showing the Azerbaijani.
 * That is what lets the editor require one language instead of five.
 */
export function parseLocalized(value: unknown): Localized {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out = {} as Localized;
  for (const locale of locales) out[locale] = str(raw[locale], LIMITS.long);
  return out;
}

function parseHandover(value: unknown): Handover {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const year = int(raw.year, 0, 2000, 2100);
  const quarter = int(raw.quarter, 0, 1, 4);
  // Either both are usable or the building is treated as delivered.
  return year && quarter ? { year, quarter } : null;
}

/**
 * An empty five-language map, or the words a legacy key used to stand for.
 *
 * This is the whole of the location migration. A project document written
 * before locations were free text holds `city: "batumi"` and no `location`;
 * read through here it comes back as a real localized name — the same five
 * spellings the site has always shown — so an untouched project keeps its
 * place in the filter and its caption on the card, and the next save writes
 * the new shape.
 */
function parseLocation(value: unknown, legacyCity: unknown): Localized {
  const parsed = parseLocalized(value);
  if (locales.some((locale) => parsed[locale])) return parsed;

  const legacy =
    typeof legacyCity === "string" ? legacyCityLabels[legacyCity] : undefined;
  return legacy ? parseLocalized(legacy) : parsed;
}

/** The same promotion for one floor plan's name: `type: "oneBed"` -> "1+1". */
function parsePlanName(value: unknown, legacyType: unknown): Localized {
  const parsed = parseLocalized(value);
  if (locales.some((locale) => parsed[locale])) return parsed;

  const legacy =
    typeof legacyType === "string"
      ? legacyUnitTypeLabels[legacyType as keyof typeof legacyUnitTypeLabels]
      : undefined;
  return legacy ? parseLocalized(legacy) : parsed;
}

/* ------------------------------ apartment ids ----------------------------- */

/** What a stored apartment id must look like to be trusted as one. */
export const PLAN_ID_PATTERN = /^[a-z0-9]{8}$/;

/**
 * Thirty-two symbols, so the low five bits of a random byte index it without
 * bias. No `l`, `o`, `0` or `1`: an id ends up read aloud or retyped from a
 * screenshot sooner or later, and those four are the ones that get confused.
 */
const PLAN_ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/**
 * A fresh apartment id, unique among `taken`.
 *
 * Unique within the project is all that is needed, because anything pointing
 * at an apartment also names the project. Forty random bits make a clash
 * vanishingly rare anyway; the check makes it impossible.
 */
export function newPlanId(taken: ReadonlySet<string> = new Set()): string {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const id = Array.from(bytes, (byte) => PLAN_ID_ALPHABET[byte & 31]).join("");
    if (!taken.has(id)) return id;
  }
}

function planIdOf(value: unknown): string {
  return typeof value === "string" && PLAN_ID_PATTERN.test(value) ? value : "";
}

/**
 * The stored rows with every missing or duplicated id filled in, and every
 * other key left exactly as stored. `null` when nothing needed doing.
 *
 * This works on the raw array rather than going through `parsePlans`, so that
 * backfilling ids does not also normalise a document behind the broker's back:
 * a half-typed row the parser would drop is kept, and gets an id like the
 * rest. The duplicate rule is the same as the parser's: the first row keeps
 * the id and any later row claiming it gets a new one.
 */
export function withPlanIds(value: unknown): unknown[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  let changed = false;
  const rows = value.map((entry) => {
    if (!entry || typeof entry !== "object") return entry;
    const raw = entry as Record<string, unknown>;
    const id = planIdOf(raw.id);
    if (id && !seen.has(id)) {
      seen.add(id);
      return entry;
    }
    changed = true;
    const fresh = newPlanId(seen);
    seen.add(fresh);
    return { ...raw, id: fresh };
  });
  return changed ? rows : null;
}

function parsePlans(value: unknown): UnitPlan[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .map((entry): UnitPlan | null => {
      if (!entry || typeof entry !== "object") return null;
      const raw = entry as Record<string, unknown>;
      /*
       * A second row claiming an id already taken gives it up rather than
       * sharing it. Two apartments behind one id would let a sent link
       * resolve to either, which is the bug ids exist to remove. An empty id
       * is what the editor and the import action look for to fill in.
       * Counted before the drop below, over the same rows `withPlanIds`
       * walks, so the two agree on which duplicate keeps it.
       */
      let id = planIdOf(raw.id);
      if (id && seen.has(id)) id = "";
      if (id) seen.add(id);
      const boardPlan = str(raw.boardPlan, 60);
      const boardArea = Number(raw.areaSqm);
      const areaSqm = boardPlan && Number.isFinite(boardArea) && boardArea > 0 && boardArea <= 10_000
        ? boardArea : int(raw.areaSqm, 0, 1, 10_000);
      const priceFromUsd = int(raw.priceFromUsd, 0, 1);
      // An apartment with no size and no price is a blank row in the editor,
      // not a layout. The name is allowed to be missing — `projectProblems`
      // is what decides whether an unnamed one may be published.
      if (!areaSqm || (!priceFromUsd && !boardPlan)) return null;
      return {
        id,
        name: parsePlanName(raw.name, raw.type),
        ...(boardPlan ? { boardPlan } : {}),
        areaSqm,
        priceFromUsd,
        planImage: str(raw.planImage, LIMITS.url),
        badges: subsetOf<PlanBadge>(raw.badges, ALL_PLAN_BADGES),
        // Strictly `true`: absent on every row stored before the field
        // existed, and a row that cannot say it is sold is for sale.
        soldOut: raw.soldOut === true,
      };
    })
    .filter((plan): plan is UnitPlan => plan !== null);
}

function parseGallery(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry): GalleryImage | null => {
      if (!entry || typeof entry !== "object") return null;
      const raw = entry as Record<string, unknown>;
      const src = str(raw.src, LIMITS.url);
      if (!src) return null;
      return { src, kind: oneOf(raw.kind, ALL_IMAGE_KINDS, "exterior") };
    })
    .filter((image): image is GalleryImage => image !== null);
}

/**
 * Read one untrusted document into a `ProjectDoc`.
 *
 * Forgiving by design, like the leads table: these documents outlive the code
 * that wrote them, so a project saved before a field existed must still open
 * in the editor rather than crash it. Whether the result is *publishable* is
 * a separate question, answered by `projectProblems`.
 */
export function parseProjectDoc(id: string, data: unknown): ProjectDoc {
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  return {
    // The document id wins over any `slug` field: they are the same thing, and
    // the id is the one the URL actually resolves through.
    slug: str(id, LIMITS.slug),
    // Absent on a document written before this field existed; such projects
    // sort first, and the panel's import action backfills them.
    order: int(raw.order, 0, 0, 100_000),
    name: str(raw.name, LIMITS.name),
    developer: str(raw.developer, LIMITS.developer),
    status: oneOf(raw.status, ALL_STATUSES, "construction"),
    handover: parseHandover(raw.handover),
    floors: int(raw.floors, 0, 0, 300),
    image: str(raw.image, LIMITS.url),
    pricePerSqmUsd: int(raw.pricePerSqmUsd, 0, 0),
    pricesHidden: raw.pricesHidden === true,
    mapQuery: str(raw.mapQuery, LIMITS.mapQuery),
    roi: str(raw.roi, LIMITS.roi),
    amenities: subsetOf(raw.amenities, ALL_AMENITIES),
    gallery: parseGallery(raw.gallery),
    plans: parsePlans(raw.plans),
    // `raw.city` is the legacy key, read only when `location` is absent.
    location: parseLocation(raw.location, raw.city),
    district: parseLocalized(raw.district),
    imageAlt: parseLocalized(raw.imageAlt),
    about: parseLocalized(raw.about),
    highlight: parseLocalized(raw.highlight),
    visibility: parseVisibility(raw.visibility),
    motion: parseVisibility(raw.visibility) === "public" ? parseMotion(raw.motion) : null,
    layoutImages: parseLayoutImages(raw.layoutImages),
    parking: parseParking(raw.parking),
  };
}

/**
 * Only files we ship can become media sources. No remote hosts, encoded
 * traversal, query strings or legacy videoId: those would defeat the public
 * hosting boundary. A broken film does not take a valid loop off the page.
 */
export function parseMotion(value: unknown): ProjectMotion | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const path = (value: unknown, extension: string) =>
    typeof value === "string" && value.length <= LIMITS.url &&
    new RegExp(`^/projects/[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*\\.${extension}$`).test(value) ? value : "";
  const clip = (value: unknown): MotionClip | null => {
    if (!value || typeof value !== "object") return null;
    const row = value as Record<string, unknown>;
    const src = path(row.src, "mp4");
    const poster = path(row.poster, "jpg");
    // A bad small rendition falls back to the validated main file.
    return src && poster ? { src, srcSmall: path(row.srcSmall, "mp4") || src, poster } : null;
  };
  const loop = clip(raw.loop);
  const films = (Array.isArray(raw.films) ? raw.films.slice(0, 8) : []).flatMap((value) => {
    const media = clip(value);
    if (!media) return [];
    const row = value as Record<string, unknown>;
    const title = parseLocalized(row.title);
    if (!locales.some((locale) => title[locale])) return [];
    return [{ ...media, title, durationSec: int(row.durationSec, 0, 0, 7200) }];
  });
  return loop || films.length ? { loop, films } : null;
}

/**
 * Each figure on its own: a bad price leaves the count standing. All three
 * missing is no parking, so the page draws no empty section.
 */
export function parseParking(value: unknown): Parking | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const area = Number(raw.areaSqm);
  const parking: Parking = {
    spaces: int(raw.spaces, 0, 0, 10_000),
    // NEXT Oriental prices a 13.75 m² space. Preserve hundredths just like
    // apartment areas; rounding to tenths made strict assistant tools refuse it.
    areaSqm: Number.isFinite(area) && area > 0 && area <= 1000 ? Math.round(area * 100) / 100 : 0,
    priceUsd: int(raw.priceUsd, 0, 0, 10_000_000),
  };
  return parking.spaces || parking.areaSqm || parking.priceUsd ? parking : null;
}

/**
 * Absent is public; anything but "public" is VIP.
 *
 * Absent has to be public: every project stored before the field existed is
 * on the site today, and must still be tomorrow. Everything else fails
 * closed, which is the one place this parser leans that way. A value it does
 * not recognise - a typo in the console, a third tier written by a newer
 * deploy - is far cheaper as a project missing from the grid, which the
 * panel shows as VIP, than as a closed one quietly listed for everybody.
 */
function parseVisibility(value: unknown): Visibility {
  return value === undefined || value === null || value === "public"
    ? "public"
    : "vip";
}

/* ------------------------------ derivations ------------------------------ */

/**
 * The "from" price and area a project is headlined with.
 *
 * Read off the apartments still for sale. A card saying "from $89,000" after
 * the $89,000 studio has gone is quoting a price nobody can pay, and the grid's
 * price filter would file the project in a band it no longer belongs to.
 *
 * A project with every apartment sold falls back to all of them, so it still
 * shows the price it sold at rather than "$0". The editor and the projects
 * table call this too, so what the broker sees is what the site will print.
 */
export function headlineOf(
  plans: readonly Pick<UnitPlan, "priceFromUsd" | "areaSqm" | "soldOut" | "boardPlan">[],
) {
  const forSale = plans.filter((plan) => !plan.soldOut);
  const basis = forSale.length > 0 || plans.some((plan) => plan.boardPlan) ? forSale : plans;
  const prices = basis.map((plan) => plan.priceFromUsd).filter((price) => price > 0);
  return {
    priceUsd: prices.length ? Math.min(...prices) : 0,
    minAreaSqm: basis.length ? Math.min(...basis.map((plan) => plan.areaSqm)) : 0,
  };
}

/**
 * The bridge to the shape the site renders.
 *
 * `priceUsd` and `minAreaSqm` are read off the floor plans here, through
 * `headlineOf`. When the site switches from `lib/data.ts` to Firestore this
 * function is the whole of the change on the read side.
 */
export function toProject(doc: ProjectDoc): Project {
  const { priceUsd, minAreaSqm } = headlineOf(doc.plans);

  return {
    slug: doc.slug,
    name: doc.name,
    developer: doc.developer,
    location: doc.location,
    district: doc.district,
    status: doc.status,
    handover: doc.handover,
    floors: doc.floors,
    image: doc.image,
    imageAlt: doc.imageAlt,
    gallery: doc.gallery.filter(photo => photo.src !== doc.image),
    amenities: doc.amenities,
    about: doc.about,
    plans: doc.plans,
    // A project with no plans cannot be published — see `projectProblems` —
    // so a zero here is only ever seen by the editor's own preview.
    priceUsd,
    pricePerSqmUsd: doc.pricePerSqmUsd,
    pricesHidden: doc.pricesHidden,
    mapQuery: doc.mapQuery,
    minAreaSqm,
    roi: doc.roi,
    highlight: doc.highlight,
    visibility: doc.visibility,
    ...(doc.visibility === "public" && doc.motion ? { motion: doc.motion } : {}),
    ...(doc.layoutImages.length ? { layoutImages: doc.layoutImages } : {}),
    ...(doc.parking ? { parking: doc.parking } : {}),
  };
}

/** Turn a project name into a URL segment. "Vake Signature" -> "vake-signature" */
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    // Strip combining marks, so "Krtsanisi" survives and "é" becomes "e".
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.slug);
}

export function isValidSlug(value: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= LIMITS.slug;
}

/* ------------------------------ publishable ------------------------------ */

/** A field that must be filled, and the message shown when it is not. */
export type ProjectProblem = { field: string; message: string };

/** "KA" — read off the locale table so a message cannot name the wrong one. */
const SOURCE_LABEL = localeMeta[sourceLocale].label;

/**
 * What still stands between this draft and a page a visitor could read.
 *
 * Separate from parsing on purpose. Parsing decides what a document *is*, so
 * it has to accept half-finished work or the editor could not open it.
 * This decides whether the work is finished, and it is what the editor shows
 * and what gates publishing.
 *
 * Only the source language is required of the translatable fields. The
 * fallback chain ends in it, so a missing Russian district renders the
 * Georgian rather than an empty node, and demanding all five would stop a
 * project going live over a translation nobody has written yet — which the
 * panel's translate button now drafts in one press anyway.
 */
export function projectProblems(doc: ProjectDoc): ProjectProblem[] {
  const problems: ProjectProblem[] = [];
  const need = (field: string, message: string) =>
    problems.push({ field, message });

  if (!isValidSlug(doc.slug)) need("slug", "ბმულის ბოლო ნაწილი არასწორია.");
  if (!doc.name) need("name", "პროექტის სახელი სავალდებულოა.");
  if (!doc.developer) need("developer", "დეველოპერი სავალდებულოა.");
  if (!doc.image) need("image", "მთავარი სურათის ბმული სავალდებულოა.");
  if (!doc.pricePerSqmUsd && !doc.plans.some(plan => plan.boardPlan)) need("pricePerSqmUsd", "კვ.მ ფასი სავალდებულოა.");
  // ROI is not asked for (2026-09-29): the first real developer delivery had
  // none, and a required field there made the broker invent a return. An
  // empty one is simply not shown.
  if (!doc.floors) need("floors", "სართულების რაოდენობა სავალდებულოა.");
  if (doc.plans.length === 0) {
    need("plans", "სულ მცირე ერთი ბინა სავალდებულოა.");
  }
  // A nameless apartment renders as an empty card. The source language only,
  // for the same reason as the fields below: the chain covers the rest.
  if (doc.plans.some((plan) => !plan.name[sourceLocale])) {
    need("plans", `თითოეულ ბინას სახელი სჭირდება (${SOURCE_LABEL}).`);
  }
  // Payment terms and amenities are optional (the user, 2026-10-16). Most
  // developer material states neither, and requiring them made the panel
  // assistant ask instead of finish. An empty highlight is a card without
  // its terms line (the project page never showed it); empty amenities hide
  // their section. Terms stay prose when present (copy rule 5).
  for (const field of LOCALIZED_FIELDS) {
    if (field === "highlight") continue;
    if (!doc[field][sourceLocale]) {
      need(field, `${LOCALIZED_FIELD_LABELS[field]} (${SOURCE_LABEL}) შესავსებია.`);
    }
  }

  return problems;
}

/** How many of the five languages this project is fully written in. */
export function localeCompleteness(doc: ProjectDoc) {
  return locales.map((locale) => ({
    locale,
    filled: LOCALIZED_FIELDS.filter((field) => doc[field][locale]).length,
    total: LOCALIZED_FIELDS.length,
  }));
}

/* -------------------------------- blank ---------------------------------- */

const emptyLocalized = (): Localized => parseLocalized({});

/** A new, empty project — every field present so the form is never undefined. */
export function blankProjectDoc(): ProjectDoc {
  return {
    slug: "",
    order: 0,
    name: "",
    developer: "",
    status: "construction",
    handover: { year: new Date().getFullYear() + 2, quarter: 4 },
    floors: 0,
    image: "",
    pricePerSqmUsd: 0,
    pricesHidden: false,
    mapQuery: "",
    roi: "",
    amenities: [],
    gallery: [],
    plans: [],
    location: emptyLocalized(),
    district: emptyLocalized(),
    imageAlt: emptyLocalized(),
    about: emptyLocalized(),
    highlight: emptyLocalized(),
    visibility: "public",
    motion: null,
    layoutImages: [],
    parking: null,
  };
}

/**
 * Strip the derived fields off a repo `Project` to get a storable document.
 *
 * `order` cannot come from the project itself — in the repo it is the array
 * index — so the caller passes it.
 */
export function docFromProject(project: Project, order: number): ProjectDoc {
  return {
    slug: project.slug,
    order,
    name: project.name,
    developer: project.developer,
    status: project.status,
    handover: project.handover,
    floors: project.floors,
    image: project.image,
    pricePerSqmUsd: project.pricePerSqmUsd,
    pricesHidden: project.pricesHidden === true,
    mapQuery: project.mapQuery ?? "",
    roi: project.roi,
    amenities: project.amenities,
    gallery: project.gallery,
    plans: project.plans,
    location: project.location,
    district: project.district,
    imageAlt: project.imageAlt,
    about: project.about,
    highlight: project.highlight,
    visibility: project.visibility ?? "public",
    motion: project.visibility === "vip" ? null : parseMotion(project.motion),
    layoutImages: project.layoutImages ?? [],
    parking: project.parking ?? null,
  };
}

export type {
  Amenity,
  GalleryImage,
  ImageKind,
  PlanBadge,
  ProjectStatus,
  UnitPlan,
  Visibility,
};
