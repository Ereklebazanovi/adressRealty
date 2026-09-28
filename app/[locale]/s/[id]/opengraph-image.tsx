import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { INK, MARK_SRC, Rule, Wordmark } from "@/components/og/brand";
import { dict } from "@/lib/dictionary";
import { readProjects } from "@/lib/firebase/projects-read";
import { readSelection } from "@/lib/firebase/selections-read";
import { isLocale, pick } from "@/lib/i18n";
import { OG_DISPLAY, OG_SANS, ogFonts } from "@/lib/og-fonts";
import { site } from "@/lib/site";

/**
 * The share card for a personal selection - what the chat shows under the
 * link before anyone taps it.
 *
 * Built like the project card beside `projects/[slug]`, with two differences
 * that are both on purpose:
 *
 *  - **No price.** The page's figures are live, and this card is cached (see
 *    `REVALIDATE_SECONDS`). A price frozen into a preview would disagree with
 *    the page the day the price list moves - the same reason the WhatsApp
 *    message the panel writes carries no prices either.
 *  - **No name.** The client's name is on the page, but a link gets forwarded,
 *    and a preview is read by everyone in the chat it lands in. The card
 *    says what the page is and which buildings it is about; the greeting is
 *    for the person who opens it.
 *
 * Unlike the project cards this one cannot be prerendered - a selection is
 * created after every build - so it renders on first request and is cached
 * after that. WhatsApp gives a preview a short window, so the panel fetches
 * this once itself right after creating the selection, before the broker has
 * pasted the link anywhere.
 */

export const alt = `${site.name} - personal selection`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Rendered per request, like the page. It was cached for a day once, and a
 * revoked link kept its card for that day - with a photograph on it.
 */
export const dynamic = "force-dynamic";

const PLATE = { width: 468, height: 630 };

/** The same crop request as the project card - see `plateSrc` there. */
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

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();

  const selection = await readSelection(id);
  if (!selection || selection.revokedAt) notFound();

  // The cached public catalogue, and only that. A preview is read by
  // everyone in the chat the link lands in, and Satori fetches the plate by
  // URL, so a VIP photograph has no way onto this card: a selection of VIP
  // apartments previews with the mark instead.
  const projects = await readProjects();
  const photo = selection.items
    .map((item) => projects.find((p) => p.slug === item.projectSlug)?.image)
    .find(Boolean);

  const eyebrow = pick(dict.selection.eyebrow, locale).toLocaleUpperCase(locale);
  const title = pick(
    selection.items.length === 1
      ? dict.selection.headingOne
      : dict.selection.headingMany,
    locale,
  );
  const lines = selection.items.map((item) =>
    [item.snapshot.projectName, item.snapshot.planName]
      .filter(Boolean)
      .join(" · "),
  );
  const fonts = await ogFonts(locale, eyebrow + title + lines.join(""));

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
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- Satori renders plain <img>
          <img
            src={plateSrc(photo)}
            width={PLATE.width}
            height={PLATE.height}
            alt=""
            style={{ objectFit: "cover" }}
          />
        ) : (
          // Every project in it withdrawn: the mark on the warm plate
          // rather than a hole where the photograph was.
          <div
            style={{
              width: PLATE.width,
              height: PLATE.height,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: INK.surface2,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
            <img src={MARK_SRC} width={120} height={120} alt="" />
          </div>
        )}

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
                color: INK.terracotta,
              }}
            >
              {eyebrow}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: OG_DISPLAY,
                fontSize: 46,
                lineHeight: 1.14,
                color: INK.petrol,
                marginTop: 18,
              }}
            >
              {title}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <Rule margin={0} />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                marginTop: 22,
                gap: 8,
              }}
            >
              {lines.map((line, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    fontFamily: OG_SANS,
                    fontSize: 20,
                    color: INK.petrol,
                    opacity: 0.8,
                  }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
