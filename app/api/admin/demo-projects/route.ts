import { projects } from "@/lib/demo-projects";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { verifyAdmin } from "@/lib/firebase/verify-admin";

/**
 * The admin import button still needs the repo fallback portfolio. Serving it
 * only after the existing two-step broker check avoids bundling the entire
 * array into public JavaScript, including any unlisted VIP demo project.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "cache-control": "private, no-store" };
  if (!isFirebaseConfigured) {
    return Response.json({ error: "Firebase is not configured." }, { status: 503, headers });
  }
  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) {
      return Response.json({ error: admin.error }, { status: admin.status, headers });
    }
    return Response.json(projects, { headers });
  } catch (error) {
    console.error("[admin/demo-projects] failed", error);
    return Response.json({ error: "Portfolio unavailable." }, { status: 502, headers });
  }
}
