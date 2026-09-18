import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { OG_WORDMARK_SANS, OG_WORDMARK_SERIF } from "@/lib/og-fonts";

/**
 * The brand furniture both share cards are built from.
 *
 * Satori, not a browser: only flexbox and a subset of CSS, no class names, no
 * custom properties. So the palette is repeated here as literals rather than
 * read from `globals.css` — the values are the light theme's `@theme` tokens
 * and must be changed in both places, which is the price of rendering outside
 * a browser. They are the *light* theme deliberately: a share card has no
 * viewer preference to follow, and ivory is the brand's page.
 */

export const INK = {
  /** `--color-ivory` — the page ground. */
  ivory: "#f7f4ef",
  /** `--color-petrol` — primary ink, never black. */
  petrol: "#0e3a3e",
  /** `--color-rule` — hairline dividers. */
  rule: "#ded7cb",
  /** `--color-brand-500` — the logo's own terracotta. */
  terracotta: "#c15e36",
  /** `--color-brand-600` — the deeper cut the wordmark uses. */
  terracottaDeep: "#a54c2a",
  /** `--color-surface-2` — the slightly warmer plate. */
  surface2: "#f1ece3",
} as const;

/**
 * The logo mark, inlined.
 *
 * `app/icon.svg` rather than `public/logo1.png`: the artwork is 3334 × 3334
 * and would arrive as roughly 210 KB of base64 against a 500 KB budget for
 * the whole route, fonts included. The SVG is the same mark at 700 bytes.
 *
 * Read once at module scope — it does not depend on the request. The cream
 * disc behind the mark is drawn at the ivory ground's own value, so on these
 * cards it reads as no disc at all, which is how the site header shows it.
 */
const markData = await readFile(join(process.cwd(), "app", "icon.svg"), "base64");
export const MARK_SRC = `data:image/svg+xml;base64,${markData}`;

/**
 * Mark plus wordmark, as the site header locks them up.
 *
 * The supplied artwork has no wordmark, so the name is set in type — the same
 * two lines, tracking and colours as `components/ui/logo.tsx`, scaled for a
 * 1200-wide card. Anything else here would be a second, drifting logo.
 */
export function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders
          plain <img>; next/image has no meaning inside an ImageResponse. */}
      <img src={MARK_SRC} width={62} height={62} alt="" />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            fontFamily: OG_WORDMARK_SERIF,
            fontSize: 30,
            letterSpacing: 6,
            color: INK.petrol,
            lineHeight: 1,
          }}
        >
          ADDRESS
        </div>
        <div
          style={{
            fontFamily: OG_WORDMARK_SANS,
            fontSize: 14,
            letterSpacing: 5.9,
            color: INK.terracottaDeep,
            lineHeight: 1,
            marginTop: 9,
          }}
        >
          REALTY
        </div>
      </div>
    </div>
  );
}

/** A hairline, the same weight as the site's `border-rule`. */
export function Rule({ margin = 0 }: { margin?: number }) {
  return (
    <div
      style={{
        display: "flex",
        height: 1,
        width: "100%",
        backgroundColor: INK.rule,
        marginTop: margin,
        marginBottom: margin,
      }}
    />
  );
}
