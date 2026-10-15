import type { Locale } from "./i18n";

/**
 * Typefaces for the share cards.
 *
 * `ImageResponse` renders with Satori, which needs real font binaries in
 * `ttf`/`otf`/`woff` — and `next/font/google` deliberately gives us no file
 * handle, only a CSS variable. So the card fetches its own faces.
 *
 * ## Why this is not a new build-time dependency
 *
 * It looks like one. It is not: `lib/fonts.ts` already pulls six families
 * from Google at build time through `next/font/google`. If fonts.googleapis
 * is unreachable, `next build` is already failing before it reaches this
 * file. What this adds is a second request to a host the build cannot start
 * without.
 *
 * ## Why the CSS API rather than a vendored .ttf
 *
 * Asking for `text=<exact characters>` returns a font subset containing only
 * those glyphs — the whole Latin alphabet in Bodoni Moda comes back at about
 * 10 KB, against a few hundred for the full family. `ImageResponse` caps the
 * route bundle at 500 KB *including* fonts, and a project name is arbitrary
 * text supplied by a broker, so the glyph set cannot be known in advance and
 * pinned to a committed file.
 *
 * The one trick: Google serves `woff2` to modern browsers and `truetype` to
 * everything else, and Satori cannot read `woff2`. The User-Agent below is
 * what keeps the response in a format Satori can parse — it is load-bearing,
 * not boilerplate.
 */

/** Anything that is not obviously a current browser gets `truetype`. */
const LEGACY_UA = "Mozilla/5.0 (compatible)";

/** A card is on the critical path of a build, not of a request. */
const TIMEOUT_MS = 10_000;

/**
 * Satori resolves faces by name, so the card's styles name a *role* and this
 * module decides which physical family fills it for the locale at hand.
 */
export const OG_DISPLAY = "OG-Display";
export const OG_SANS = "OG-Sans";

/**
 * A second serif, loaded only to cover what the display face cannot.
 *
 * **Bodoni Moda has no ə (U+0259).** Nothing says so — the subsetter returns
 * a font either way — but asking it for "aə" yields a file byte-identical to
 * asking for "a", which is a glyph that does not exist. Azerbaijani is one of
 * the five cards and the word for real estate is *əmlak*, so without this the
 * headline breaks into two typefaces mid-word, and it breaks *into the sans*,
 * because Archivo was the only other font on offer.
 *
 * Playfair Display carries ə and is the face `--font-display` already names
 * second in `globals.css`, so a glyph that falls through lands where the site
 * would have put it. It is never selected by name — only reached by Satori's
 * own fallback, one glyph at a time.
 */
export const OG_DISPLAY_FALLBACK = "OG-Display-Fallback";

/**
 * The wordmark's two faces, which do not follow the locale.
 *
 * On the site the logo is always Bodoni over Archivo: `--font-display` lists
 * Bodoni first for every language, and it carries Latin, so a Georgian page
 * still sets ADRESS in Bodoni. A card that let the locale choose here would
 * set the logo in Noto on `/ka` and Playfair on `/ru` — a mark that changes
 * typeface depending on who is reading it, which is not a mark.
 *
 * Both are subset to the fourteen letters of the lockup, so the pair costs
 * about four kilobytes and is fetched once for the whole build.
 */
export const OG_WORDMARK_SERIF = "OG-Wordmark-Serif";
export const OG_WORDMARK_SANS = "OG-Wordmark-Sans";

/** Every character the lockup draws. */
const WORDMARK_TEXT = "ADERSLTY";

/**
 * Which family plays each role, per locale.
 *
 * The same split `lib/fonts.ts` makes for the site, and for the same reason:
 * Bodoni Moda and Archivo carry Latin — Azerbaijani ə and Turkish ı/ğ/ş
 * included — but neither has Georgian or Cyrillic. Noto covers Georgian,
 * Playfair and Inter cover Russian. A card set in a family missing its own
 * script renders as empty boxes, so this mapping is not cosmetic.
 *
 * Each value is a CSS2 `family=` spec, axes and all.
 */
const FACES: Record<
  Locale,
  { display: string; displaySerifFallback?: string; sans: string }
> = {
  az: {
    display: "Bodoni+Moda:opsz,wght@6..96,400",
    displaySerifFallback: "Playfair+Display:wght@400",
    sans: "Archivo:wght@500",
  },
  tr: {
    display: "Bodoni+Moda:opsz,wght@6..96,400",
    displaySerifFallback: "Playfair+Display:wght@400",
    sans: "Archivo:wght@500",
  },
  en: {
    display: "Bodoni+Moda:opsz,wght@6..96,400",
    displaySerifFallback: "Playfair+Display:wght@400",
    sans: "Archivo:wght@500",
  },
  ka: {
    display: "Noto+Serif+Georgian:wght@400",
    sans: "Noto+Sans+Georgian:wght@500",
  },
  ru: { display: "Playfair+Display:wght@400", sans: "Inter:wght@500" },
};

/**
 * Keyed by family plus the *set* of characters, not the string.
 *
 * Six project cards in one language ask for six different names out of one
 * alphabet, so normalising to sorted unique characters turns what would be
 * six misses into one hit. Build-lifetime only; nothing here is per-request.
 */
const cache = new Map<string, Promise<ArrayBuffer>>();

function glyphKey(text: string) {
  return [...new Set(text)].sort().join("");
}

async function fetchSubset(spec: string, glyphs: string): Promise<ArrayBuffer> {
  const cssUrl =
    `https://fonts.googleapis.com/css2?family=${spec}` +
    `&text=${encodeURIComponent(glyphs)}`;

  const css = await fetch(cssUrl, {
    headers: { "user-agent": LEGACY_UA },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!css.ok) {
    throw new Error(`[og-fonts] ${spec}: stylesheet ${css.status}`);
  }

  const source = /src:\s*url\((https:\/\/[^)]+)\)\s*format\('truetype'\)/.exec(
    await css.text(),
  );
  if (!source) {
    // Worth failing loudly: silently losing the subset would mean a card
    // rendered in a fallback face, which nobody would notice until a client
    // saw the wrong typeface in a WhatsApp preview.
    throw new Error(`[og-fonts] ${spec}: no truetype source in stylesheet`);
  }

  const binary = await fetch(source[1], {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!binary.ok) {
    throw new Error(`[og-fonts] ${spec}: font ${binary.status}`);
  }

  return binary.arrayBuffer();
}

/**
 * Three tries, then fail loudly as before. On 2026-10-15 one slow answer from
 * fonts.gstatic.com failed two production builds in a row ("fetch failed" on
 * a Boulevard card), and the rejected promise stayed cached, so every later
 * card in the build failed with it. A transient blip now costs seconds.
 */
async function fetchSubsetWithRetry(spec: string, glyphs: string): Promise<ArrayBuffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchSubset(spec, glyphs);
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
}

function load(spec: string, text: string) {
  const glyphs = glyphKey(text);
  const key = `${spec}|${glyphs}`;

  let pending = cache.get(key);
  if (!pending) {
    // The promise is cached rather than its result, so two cards rendering in
    // parallel at build time share one request instead of racing. A failure
    // is evicted, so the next card asks again instead of inheriting it.
    pending = fetchSubsetWithRetry(spec, glyphs);
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}

export type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500;
  style: "normal";
};

/**
 * The two faces a card needs, subset to exactly the text it will draw.
 *
 * Pass every string that appears on the card — including the ones set in the
 * other role. Satori falls back across the fonts it is given, so a glyph
 * missing from the display face is still drawn if the sans face has it, and
 * that only works if both were subset against the whole text.
 */
export async function ogFonts(locale: Locale, text: string): Promise<OgFont[]> {
  const faces = FACES[locale];

  const [display, serifFallback, sans, markSerif, markSans] = await Promise.all(
    [
      load(faces.display, text),
      faces.displaySerifFallback
        ? load(faces.displaySerifFallback, text)
        : undefined,
      load(faces.sans, text),
      load("Bodoni+Moda:opsz,wght@6..96,400", WORDMARK_TEXT),
      load("Archivo:wght@500", WORDMARK_TEXT),
    ],
  );

  return [
    { name: OG_DISPLAY, data: display, weight: 400, style: "normal" },
    // Order matters: Satori walks the list for a glyph the named face lacks,
    // so the serif has to sit between the display face and the sans.
    ...(serifFallback
      ? [
          {
            name: OG_DISPLAY_FALLBACK,
            data: serifFallback,
            weight: 400 as const,
            style: "normal" as const,
          },
        ]
      : []),
    { name: OG_SANS, data: sans, weight: 500, style: "normal" },
    // Last, so they never win a fallback search. They hold eight letters
    // between them and are referenced by name only, from the lockup.
    { name: OG_WORDMARK_SERIF, data: markSerif, weight: 400, style: "normal" },
    { name: OG_WORDMARK_SANS, data: markSans, weight: 500, style: "normal" },
  ];
}
