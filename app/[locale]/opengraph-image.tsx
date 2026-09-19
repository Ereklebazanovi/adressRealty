import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { INK, Rule, Wordmark } from "@/components/og/brand";
import { dict } from "@/lib/dictionary";
import { isLocale, locales, pick } from "@/lib/i18n";
import { OG_DISPLAY, OG_SANS, ogFonts } from "@/lib/og-fonts";
import { shareHeadline, site } from "@/lib/site";

/**
 * The share card for the home page — what a link to the site looks like when
 * a broker drops it into WhatsApp.
 *
 * That is not a detail here: the agency's whole distribution is a broker
 * sending a link to an investor in Baku or Istanbul. Without this file the
 * preview is a bare blue link, which reads as something forwarded rather than
 * something published.
 *
 * ## Why a generated image and not a .jpg in /public
 *
 * Five languages. A static file would be one language for everyone, or five
 * files that drift from the copy they quote. This one is assembled from the
 * same `shareHeadline`, `dict.hero.eyebrowPlaces` and `statCommission` the page
 * itself renders, so the card cannot say something the site does not.
 *
 * ## Composition
 *
 * A title page, not a banner: the mark and wordmark small at the top, the
 * claim set large in the display face, and the two figures that matter — the
 * country and the 0% — stated on the baseline under a hairline. It is the
 * `StatsBand` idiom lifted onto paper, which is why it looks like this site
 * and not like a template.
 */

/**
 * One string for all five languages: `alt` is a static export and cannot be
 * generated per locale. So it describes the card rather than repeating its
 * headline — which is what an alt is for.
 */
export const alt = `${site.name} - premium real estate and investment agency in Georgia, 0% buyer commission`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The parent layout pins the locale set, but an image route is its own route
 * and enumerates them again — without this the five cards are rendered on
 * demand instead of at build time.
 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const headline = pick(shareHeadline, locale);
  /*
   * The country, not a list of cities.
   *
   * The card used to draw "TBILISI · BATUMI", which dated the moment the
   * portfolio reached a resort. It is also the line most often seen out of
   * context — pasted into WhatsApp — where naming two cities reads as the
   * whole of what the agency sells.
   */
  const places = pick(dict.hero.eyebrowPlaces, locale).toLocaleUpperCase(
    locale,
  );

  /*
   * Uppercased here rather than with `textTransform`.
   *
   * The font is subset to exactly the characters passed to `ogFonts`, so a
   * transform applied at render time would ask for glyphs — İ in Azerbaijani,
   * Mtavruli in Georgian — that were never downloaded, and they would come
   * out as empty boxes. Casing with the locale also gets those right:
   * `i` uppercases to `İ` for az and tr, and the site's own `.eyebrow` rule
   * puts Georgian in Mtavruli exactly this way.
   */
  const commission = pick(dict.hero.statCommission, locale).toLocaleUpperCase(
    locale,
  );

  const fonts = await ogFonts(
    locale,
    headline + places + commission + "0%",
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: INK.ivory,
          padding: "68px 76px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Wordmark />
          <Rule margin={44} />
        </div>

        <div
          style={{
            display: "flex",
            fontFamily: OG_DISPLAY,
            /*
             * Two sizes, chosen by how long the sentence is.
             *
             * The claim is two lines in Azerbaijani and Turkish and three in
             * Georgian and Russian, which at one fixed size puts the third
             * line into the hairline above the figures. Stepping down past a
             * threshold is what a typesetter does with a fixed plate, and it
             * keeps the card from depending on a measurement Satori will not
             * give us before it has laid the text out.
             */
            fontSize: headline.length > 44 ? 58 : 68,
            lineHeight: 1.14,
            color: INK.petrol,
            // Held back from the full width so the line breaks where a
            // typesetter would break it rather than at the card's edge.
            maxWidth: 940,
          }}
        >
          {headline}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <Rule margin={0} />
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              marginTop: 34,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: OG_SANS,
                fontSize: 19,
                letterSpacing: 4.2,
                color: INK.petrol,
                opacity: 0.72,
                paddingBottom: 8,
              }}
            >
              {places}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: OG_DISPLAY,
                  fontSize: 72,
                  lineHeight: 1,
                  color: INK.terracotta,
                }}
              >
                0%
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: OG_SANS,
                  fontSize: 15,
                  letterSpacing: 3.4,
                  lineHeight: 1.5,
                  color: INK.petrol,
                  opacity: 0.72,
                  maxWidth: 190,
                  paddingBottom: 4,
                }}
              >
                {commission}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
