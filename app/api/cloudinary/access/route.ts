import { verifyAdmin } from "@/lib/firebase/verify-admin";
import { photosWithAccess } from "@/lib/photo-access";

/**
 * POST /api/cloudinary/access - copies of a project's pictures in the access
 * its new visibility needs, for a broker switching it between public and VIP.
 * The broker's own save then writes the new URLs; this route changes no
 * project and deletes nothing. See lib/photo-access.ts.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
  const admin = await verifyAdmin(request);
  if (!admin.ok) return json({ error: "ოფისის ანგარიშით შედით." }, admin.status);
  const body = (await request.json().catch(() => null)) as { images?: unknown; visibility?: unknown } | null;
  try {
    return json({ photos: await photosWithAccess(body?.images, body?.visibility) });
  } catch (error) {
    const message = error instanceof Error && /[Ⴀ-ჿ]/u.test(error.message) ? error.message : "ფოტოების ასლი ვერ შეიქმნა. კვლავ სცადეთ.";
    console.error("[cloudinary] access copy failed:", message);
    return json({ error: message }, 400);
  }
}
