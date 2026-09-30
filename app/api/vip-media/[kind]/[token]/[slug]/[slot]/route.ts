import sharp from "sharp";
import { readPrivilegedProject } from "@/lib/firebase/projects-privileged";
import { readSelection } from "@/lib/firebase/selections-read";
import { readVipAccess } from "@/lib/firebase/vip-access-read";
import { fetchVipSource, vipSourceOf } from "@/lib/vip-media";

/**
 * A checked image gateway. A Cloudinary authenticated original or its signed
 * URL never reaches the client; every request checks the bearer link again,
 * so revocation also closes photographs. No CDN or Next image-optimizer cache
 * may preserve the bytes after a link is revoked.
 */
export const dynamic = "force-dynamic";

const HIDDEN = { "cache-control": "private, no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers: HIDDEN });

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/vip-media/[kind]/[token]/[slug]/[slot]">,
) {
  const { kind, token, slug, slot } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !/^(cover|gallery-\d{1,3}|plan-\d{1,2}|layout-\d{1,3})$/.test(slot)) return missing();

  if (kind === "vip") {
    const access = await readVipAccess(token);
    if (!access || access.revokedAt) return missing();
  } else if (kind === "s") {
    const selection = await readSelection(token);
    if (!selection || selection.revokedAt || !selection.items.some((item) => item.projectSlug === slug)) return missing();
  } else {
    return missing();
  }

  try {
    const project = await readPrivilegedProject(slug);
    if (!project || project.visibility !== "vip") return missing();
    const source = vipSourceOf(project, slot);
    if (!source) return missing();
    const response = await fetchVipSource(source);
    if (!response) return missing();
    const bytes = await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    return new Response(new Uint8Array(bytes), {
      headers: { ...HIDDEN, "content-type": "image/webp" },
    });
  } catch {
    console.error("[vip-media] image read failed");
    return new Response(null, { status: 503, headers: HIDDEN });
  }
}
