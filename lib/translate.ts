import { locales, type Locale } from "./i18n";

/**
 * Machine translation, for the panel's "fill the other four languages" button.
 *
 * MyMemory, because it is free, needs no key and no account, and — measured
 * against this project's own Georgian copy before it was chosen — handles the
 * `ka` pairs the site actually depends on. A broker writes a project once and
 * gets a draft of the other four languages back.
 *
 * **It is a draft generator, not a translator of record.** On a 230-character
 * paragraph of the repo's own copy it merged two clauses and changed what the
 * sentence claimed about the building; on a short phrase it read "full of
 * light" as "not heavy". Everything here is built around that: the panel never
 * overwrites a human's words, and it says out loud that the result needs
 * reading. The terminology this project cares about — apartment and not lot,
 * premium and not boutique — is not something this service knows about.
 */

const ENDPOINT = "https://api.mymemory.translated.net/get";

/**
 * The hard ceiling, from the service and not from taste.
 *
 * At 600 characters the response is still HTTP 200, but `responseStatus` is
 * `"403"` and the translation field holds the words "QUERY LENGTH LIMIT
 * EXCEEDED" — which is a string that lands in a project's Russian description
 * unless something catches it. At 1500 the endpoint stops answering in JSON
 * at all and `response.json()` throws. Measured, both of them.
 */
const MAX_QUERY_CHARS = 500;

/** Chunks are cut below the ceiling, so a rounding error cannot reach it. */
const CHUNK_CHARS = 440;

/** A translation is one small request; a slow one is a failed one. */
const TIMEOUT_MS = 12_000;

/**
 * How many requests are in flight at once.
 *
 * Low on purpose. A project's five texts across four languages is already
 * dozens of calls, and the daily quota belongs to the whole deployment rather
 * than to the broker who pressed the button — so this is paced rather than
 * fired off as one burst that the service would start refusing halfway
 * through.
 */
const CONCURRENCY = 3;

/* ------------------------------- guardrails ------------------------------ */

/**
 * The service's own failure messages, which arrive *as the translation*.
 *
 * MyMemory answers 200 and puts the complaint in the field where the words
 * should be, so this is the difference between an empty field and a project
 * page that says QUERY LENGTH LIMIT EXCEEDED in Azerbaijani.
 */
const WARNING_PATTERNS = [
  /MYMEMORY\s+WARNING/i,
  /QUERY\s+LENGTH\s+LIMIT/i,
  /ALL\s+AVAILABLE\s+FREE\s+TRANSLATIONS/i,
  /INVALID\s+LANGUAGE\s+PAIR/i,
  /PLEASE\s+CONTACT\s+US/i,
];

/**
 * Text that arrived as question marks.
 *
 * A non-ASCII string that loses its encoding somewhere in transit comes back
 * as one `?` per character, and the service reports a *high* match score for
 * it — so this shape has to be rejected by looking at it, not by trusting the
 * response. It is how a wrong answer about this very API got believed once.
 */
function isCorrupted(text: string) {
  const marks = (text.match(/\?/g) ?? []).length;
  return marks > 2 && marks / Math.max(text.length, 1) > 0.3;
}

/** The handful of entities the service escapes in its output. */
function decodeEntities(text: string) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    // Last, so a double-escaped entity does not decode into a tag.
    .replace(/&amp;/g, "&");
}

/**
 * The two house rules that can be applied without reading the sentence.
 *
 * An em dash becomes a plain hyphen, because no visible copy on this site
 * carries one. A range en dash is left alone — that is a different mark doing
 * a different job. And the first letter is capitalised for every language
 * that has cases at all: the service returns "uSDT", "полная" and
 * "uluslararası" at the start of a sentence, which is a mechanical fault
 * rather than a translation choice. Georgian has no capitals, so it is
 * exempt.
 */
function applyHouseStyle(text: string, target: Locale) {
  const dashed = text.replace(/—/g, "-");
  if (target === "ka") return dashed;

  const first = dashed.charAt(0);
  return first && first === first.toLowerCase() && first !== first.toUpperCase()
    ? first.toUpperCase() + dashed.slice(1)
    : dashed;
}

/* -------------------------------- chunking ------------------------------- */

/**
 * Split text into pieces the endpoint will accept, on sentence boundaries.
 *
 * A project's `about` runs to four thousand characters, which is nine
 * requests, so where the cuts land is visible in the result: cutting
 * mid-sentence gives the translator half a clause and it invents the rest.
 * Sentences first, then words, then — only if a single word is somehow longer
 * than the ceiling — a hard cut.
 */
export function chunkForTranslation(text: string, size = CHUNK_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= size) return [trimmed];

  // Keep the punctuation with the sentence it closes.
  const sentences = trimmed.split(/(?<=[.!?…:;])\s+/);
  const chunks: string[] = [];
  let current = "";

  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };

  for (const sentence of sentences) {
    for (const piece of splitLongSentence(sentence, size)) {
      if (!current) {
        current = piece;
      } else if (current.length + 1 + piece.length <= size) {
        current += ` ${piece}`;
      } else {
        push();
        current = piece;
      }
    }
  }
  push();

  return chunks;
}

/** One sentence that is itself over the ceiling, cut on spaces. */
function splitLongSentence(sentence: string, size: number): string[] {
  if (sentence.length <= size) return [sentence];

  const out: string[] = [];
  let rest = sentence;
  while (rest.length > size) {
    const window = rest.slice(0, size);
    const cut = window.lastIndexOf(" ");
    // No space in a whole window means one very long token; cut it anyway,
    // because the alternative is a request the service refuses outright.
    const at = cut > size * 0.5 ? cut : size;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/* -------------------------------- requests ------------------------------- */

export type TranslateFailure =
  | "empty"
  | "quota"
  | "corrupted"
  | "network"
  | "unavailable";

type ChunkResult =
  | { ok: true; text: string }
  | { ok: false; reason: TranslateFailure };

/**
 * One chunk, one request.
 *
 * `email` is MyMemory's `de` parameter. It raises the anonymous daily quota,
 * which is shared by the whole deployment rather than held per broker, so it
 * is worth setting — see `MYMEMORY_EMAIL` in `.env.example`.
 */
async function translateChunk(
  text: string,
  source: Locale,
  target: Locale,
  email: string,
): Promise<ChunkResult> {
  if (text.length > MAX_QUERY_CHARS) return { ok: false, reason: "quota" };

  const params = new URLSearchParams({
    q: text,
    langpair: `${source}|${target}`,
  });
  if (email) params.set("de", email);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${ENDPOINT}?${params}`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, reason: "unavailable" };

    // Over a certain size the endpoint answers in HTML, so the parse is the
    // check — a thrown `json()` is a failure like any other, not a crash.
    const body = (await response.json()) as {
      responseStatus?: number | string;
      responseData?: { translatedText?: string };
    };

    // `responseStatus` is a number on success and a *string* on refusal.
    if (String(body.responseStatus ?? "") !== "200") {
      return { ok: false, reason: "quota" };
    }

    const raw = decodeEntities(body.responseData?.translatedText ?? "").trim();
    if (!raw) return { ok: false, reason: "empty" };
    if (WARNING_PATTERNS.some((pattern) => pattern.test(raw))) {
      return { ok: false, reason: "quota" };
    }
    if (isCorrupted(raw)) return { ok: false, reason: "corrupted" };

    return { ok: true, text: raw };
  } catch {
    return { ok: false, reason: "network" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One field into one language.
 *
 * Every chunk has to land. A paragraph that translates its first half and
 * drops the second is worse than one that stays empty, because the broker
 * would have to notice the missing half to know anything went wrong — and an
 * empty field is already handled: the site falls back through the locale
 * chain and the panel's checklist says it is unwritten.
 */
async function translateText(
  text: string,
  source: Locale,
  target: Locale,
  email: string,
): Promise<ChunkResult> {
  const chunks = chunkForTranslation(text);
  if (chunks.length === 0) return { ok: false, reason: "empty" };

  const parts: string[] = [];
  for (const chunk of chunks) {
    const result = await translateChunk(chunk, source, target, email);
    if (!result.ok) return result;
    parts.push(result.text);
  }

  return { ok: true, text: applyHouseStyle(parts.join(" "), target) };
}

/* --------------------------------- batch --------------------------------- */

/** One thing to translate: an id the caller chose, and the text. */
export type TranslateItem = { id: string; text: string };

export type TranslateResult = {
  id: string;
  /** Only the languages that came back clean. */
  translations: Partial<Record<Locale, string>>;
  /** The languages that did not, so the panel can say how many. */
  failed: Locale[];
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * Translate a batch, paced.
 *
 * Every (item, language) pair is a job, and the jobs run a few at a time
 * through one shared cursor — so a project with one long `about` and four
 * short fields does not leave three workers idle waiting for the long one.
 * A failed job costs that one language on that one field and nothing else.
 */
export async function translateBatch(
  items: TranslateItem[],
  source: Locale,
  targets: Locale[],
  email: string,
): Promise<TranslateResult[]> {
  const results = new Map<string, TranslateResult>(
    items.map((item) => [item.id, { id: item.id, translations: {}, failed: [] }]),
  );

  const jobs = items.flatMap((item) =>
    targets.map((target) => ({ item, target })),
  );

  let cursor = 0;
  const worker = async () => {
    for (;;) {
      const index = cursor++;
      if (index >= jobs.length) return;
      const { item, target } = jobs[index];

      const outcome = await translateText(item.text, source, target, email);
      const entry = results.get(item.id);
      if (!entry) continue;
      if (outcome.ok) entry.translations[target] = outcome.text;
      else entry.failed.push(target);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker),
  );

  return [...results.values()];
}
