import sharp from "sharp";
import { verifyAdmin } from "@/lib/firebase/verify-admin";
import { signedVipSource } from "@/lib/vip-media";

/** A broker can inspect a private upload without exposing a signed URL. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) return new Response(null, { status: admin.status, headers: { "cache-control": "no-store" } });
  const body = (await request.json().catch(() => null)) as { source?: unknown } | null;
  const signed = typeof body?.source === "string" ? signedVipSource(body.source) : null;
  if (!signed) return new Response(null, { status: 400, headers: { "cache-control": "no-store" } });
  try {
    const source = await fetch(signed, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!source.ok) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
    const preview = await sharp(Buffer.from(await source.arrayBuffer()))
      .rotate().resize({ width: 320, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
    return new Response(new Uint8Array(preview), {
      headers: { "content-type": "image/webp", "cache-control": "private, no-store", "x-robots-tag": "noindex" },
    });
  } catch {
    console.error("[cloudinary] protected preview failed");
    return new Response(null, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
