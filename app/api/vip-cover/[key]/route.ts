import sharp from "sharp";
import { readProjects } from "@/lib/firebase/projects-read";
import { VIP_COVER_KEY_PATTERN, vipCoverKey } from "@/lib/vip-key";

/**
 * GET /api/vip-cover/{key} - a VIP project's photograph, already unreadable.
 *
 * The blurred cards on /vip cannot use the photograph and blur it in CSS:
 * the original URL would be in the HTML, one "open image in new tab" away,
 * and a CSS filter is a request the browser is free to ignore. So the
 * reduction happens here, before anything leaves the server: the photograph
 * is cut down to 48×36 pixels. The browser scales that back up and softens
 * it, which is only cosmetic - there is nothing left to recover.
 *
 * Only VIP projects are served. An unknown key, or a key for a public
 * project, is a 404: this must not become an image proxy for anything the
 * portfolio holds.
 *
 * Cached hard at the edge. The key is derived from the slug and a server
 * secret, so it is stable across deploys, and a new photograph for the same
 * project is the rare case the hour-long `s-maxage` is short enough for.
 */

/** Width and height of what is sent. The card is 4:3 on a phone, 3:2 wider. */
const W = 48;
const H = 36;

function notFound() {
  return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
}

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/vip-cover/[key]">,
) {
  const { key } = await ctx.params;
  if (!VIP_COVER_KEY_PATTERN.test(key)) return notFound();

  const projects = await readProjects({ includeVip: true });
  const project = projects.find(
    (entry) => entry.visibility === "vip" && vipCoverKey(entry.slug) === key,
  );
  if (!project?.image) return notFound();

  try {
    // Not through the data cache: a photograph can exceed its 2 MB item
    // limit, and the response below is what gets cached anyway.
    const original = await fetch(project.image, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!original.ok) return notFound();

    const tiny = await sharp(Buffer.from(await original.arrayBuffer()))
      .resize(W, H, { fit: "cover" })
      .blur(0.8)
      .jpeg({ quality: 70 })
      .toBuffer();

    return new Response(new Uint8Array(tiny), {
      headers: {
        "content-type": "image/jpeg",
        "cache-control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("[vip-cover] failed", {
      error: error instanceof Error ? error.message : error,
    });
    return notFound();
  }
}
