import { revalidatePath, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { verifyAdmin } from "@/lib/firebase/verify-admin";
import { PROJECTS_TAG } from "@/lib/firebase/projects-read";
import { SETTINGS_TAG } from "@/lib/firebase/settings-read";
import { PAGES_TAG } from "@/lib/firebase/pages-read";

/**
 * POST /api/revalidate — drop the site's cached reads, now.
 *
 * The showcase and the settings are read through `fetch` with an hour-long
 * revalidate window. That window is the floor, not the ceiling: a broker who
 * has just published a project wants the link to work immediately, not at the
 * top of the hour. This endpoint is what closes that gap, and the panel calls
 * it after every save.
 *
 * Who may call it is decided by `verifyAdmin`, which asks the security rules
 * rather than deciding for itself — see that file. Until the `admins/{uid}`
 * read rule is published this returns 403, and the panel treats that as
 * "saved, the cache will catch up within the hour" rather than a failed save.
 *
 * Worst case if this were left open: someone could purge a CDN cache. Small,
 * but not nothing, and a four-line rule is cheaper than leaving it open.
 */

export const dynamic = "force-dynamic";

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  if (!isFirebaseConfigured) {
    return json({ ok: false, error: "Firebase is not configured." }, 503);
  }

  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) {
      return json({ ok: false, error: admin.error }, admin.status);
    }

    /*
     * Every tag, always. The two reads share one ISR window anyway, so
     * purging only one would leave the pages holding the other's stale copy
     * until the hour was up — which would look exactly like a bug.
     *
     * `{ expire: 0 }` rather than the documented `"max"` profile, and that is
     * the whole point of this endpoint. `"max"` serves stale content while it
     * revalidates in the background, so the broker who just published would
     * reload and still see the old page. Zero makes the next request block
     * until the new content is ready — one slow load, in exchange for the
     * change actually being there when they look.
     */
    revalidateTag(PROJECTS_TAG, { expire: 0 });
    revalidateTag(SETTINGS_TAG, { expire: 0 });
    // Page content and uploaded files (2026-09-27), on the same window.
    revalidateTag(PAGES_TAG, { expire: 0 });
    // Metadata routes have their own cached response. Expiring the reader's
    // tag alone left a newly published project absent from discovery.
    revalidatePath("/sitemap.xml");

    return json({ ok: true, revalidated: [PROJECTS_TAG, SETTINGS_TAG, PAGES_TAG] }, 200);
  } catch (error) {
    console.error("[revalidate] failed", {
      error: error instanceof Error ? error.message : error,
    });
    return json({ ok: false, error: "Revalidation failed." }, 502);
  }
}
