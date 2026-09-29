import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { INK, Rule, Wordmark } from "@/components/og/brand";
import { dict, fill } from "@/lib/dictionary";
import { readProjectBySlug, readProjects } from "@/lib/firebase/projects-read";
import { formatHandover, isLocale, locales, pick } from "@/lib/i18n";
import { OG_DISPLAY, OG_SANS, ogFonts } from "@/lib/og-fonts";
import { formatAmount } from "@/lib/utils";
import { site } from "@/lib/site";

/**
 * The share card for one project.
 *
 * This file exists for two reasons, and the first one is not optional:
 * file-based metadata **overrides** `generateMetadata`, so the moment
 * `app/[locale]/opengraph-image.tsx` was added, every project link would have
 * previewed as the agency card unless this sat beside it.
 *
 * The second is the better reason. The page used to hand the raw building
 * photograph to `openGraph.images`, and a raw photograph has two problems in
 * a WhatsApp preview: it arrives at whatever aspect ratio the developer shot
 * it in and gets cropped by the client, and it says nothing. A card says the
 * price. For an investor deciding whether to open a forwarded link, the price
 * is the whole decision — so it belongs in the preview, not behind it.
 */

/** Static, like the home card's: it describes the card, not the project. */
export const alt = `${site.name} - project card: photograph, location and starting price`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The photograph's column, and so the crop the sources are asked for. */
const PLATE = { width: 468, height: 630 };

/**
 * Ask the image host for the crop instead of downloading the master.
 *
 * Both hosts are already named in `next.config.ts` — they are the only two
 * the site will render at all — so recognising them here adds no new coupling.
 * Without it, thirty cards each pull a multi-megabyte original through Satori
 * at build time, which is slow when it works and a timeout when it does not.
 * An unknown host is passed through untouched rather than guessed at.
 */
function plateSrc(url: string) {
  const crop = `w_${PLATE.width},h_${PLATE.height},c_fill,g_auto,q_auto`;

  if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    return url.replace("/image/upload/", `/image/upload/${crop}/`);
  }
  if (url.includes("images.unsplash.com")) {
    return `${url}?w=${PLATE.width}&h=${PLATE.height}&fit=crop&q=70`;
  }
  return url;
}

/**
 * Both params, spelled out — `{ locale, slug }`, not `{ slug }`.
 *
 * The page beside this file returns only the slug and still prerenders in
 * five languages, because a page inherits the locale from the
 * `generateStaticParams` on `app/[locale]/layout.tsx`. An image route is a
 * Route Handler, not a page: it is not under that layout in the way that
 * inheritance needs, so a slug-only list leaves the route dynamic and every
 * card is rendered on first request instead.
 *
 * That failure is quiet and it is the exact bug this file exists to fix.
 * WhatsApp gives a link preview a short window; a card that has to fetch two
 * fonts and a photograph and run Satori before it answers will miss it, and
 * the preview falls back to no image at all — with nothing in the build log
 * to say so. Verified by counting entries in `.next/prerender-manifest.json`,
 * which is the only place the difference shows.
 *
 * VIP projects are included, unlike on the page beside this file. WhatsApp
 * is the only way a VIP project travels, so its card is the one that most
 * needs to be ready, and prerendering one lists it nowhere: an image URL is
 * referenced only from the head of the page it belongs to.
 */
export async function generateStaticParams() {
  const projects = await readProjects();
  return locales.flatMap((locale) =>
    projects.map((project) => ({ locale, slug: project.slug })),
  );
}

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const project = await readProjectBySlug(slug);
  if (!project) notFound();

  const place = [
    pick(project.location, locale),
    pick(project.district, locale),
  ]
    .join(" · ")
    .toLocaleUpperCase(locale);

  // Cased in JS for the same reason as the home card: the faces are subset to
  // exactly these strings, so a render-time transform would ask for glyphs
  // that were never fetched.
  const priceLabel = pick(dict.card.startingPrice, locale).toLocaleUpperCase(
    locale,
  );
  const price = project.priceUsd > 0 ? `$${formatAmount(project.priceUsd)}` : pick(dict.card.priceOnRequest, locale);

  const timing = project.handover
    ? formatHandover(pick(dict.card.handover, locale), project.handover)
    : pick(dict.card.delivered, locale);
  const area = fill(pick(dict.card.minArea, locale), {
    v: project.minAreaSqm,
  });
  const footnote = `${area} · ${timing}`.toLocaleUpperCase(locale);

  const fonts = await ogFonts(
    locale,
    project.name +
      project.developer +
      place +
      priceLabel +
      price +
      footnote,
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: INK.ivory,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori
            renders plain <img>; next/image has no meaning here. */}
        <img
          src={plateSrc(project.image)}
          width={PLATE.width}
          height={PLATE.height}
          alt=""
          style={{ objectFit: "cover" }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
            padding: "60px 60px 56px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Wordmark />
            <Rule margin={36} />
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontFamily: OG_SANS,
                fontSize: 15,
                letterSpacing: 3.6,
                color: INK.petrol,
                opacity: 0.66,
              }}
            >
              {place}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: OG_DISPLAY,
                fontSize: 54,
                lineHeight: 1.1,
                color: INK.petrol,
                marginTop: 18,
              }}
            >
              {project.name}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <Rule margin={0} />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                marginTop: 28,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontFamily: OG_SANS,
                  fontSize: 14,
                  letterSpacing: 3.2,
                  color: INK.petrol,
                  opacity: 0.66,
                }}
              >
                {priceLabel}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: OG_DISPLAY,
                  fontSize: 60,
                  lineHeight: 1,
                  color: INK.terracotta,
                  marginTop: 12,
                }}
              >
                {price}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: OG_SANS,
                  fontSize: 14,
                  letterSpacing: 2.6,
                  color: INK.petrol,
                  opacity: 0.58,
                  marginTop: 16,
                }}
              >
                {footnote}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
