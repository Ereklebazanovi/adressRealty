import type { NextRequest } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase";
import { recordView } from "@/lib/firebase/selection-views";
import { SELECTION_ID_PATTERN } from "@/lib/selections";

/**
 * POST /api/selections/{id}/view - "the client opened the link".
 *
 * Called by `ViewBeacon` in the browser, never by the page's server render.
 * That is the whole design: the WhatsApp link preview is fetched by the
 * *broker's* phone the moment they paste the link, and a count taken on
 * render would mark every selection opened before the client had seen it.
 * A preview fetcher does not run JavaScript, so it never reaches here.
 *
 * Always answers 204, whether the id exists, was revoked or the write
 * failed. The beacon discards the answer anyway, and an endpoint that said
 * which ids exist would be a way to find live links by guessing.
 */

/** A side effect, not a document. */
export const dynamic = "force-dynamic";

function noContent() {
  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}

/** The same check as `/api/leads`: only when an `Origin` is actually sent. */
function isForeignOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/selections/[id]/view">,
) {
  if (isForeignOrigin(request)) {
    return new Response(null, { status: 403 });
  }

  const { id } = await ctx.params;
  if (!SELECTION_ID_PATTERN.test(id) || !isFirebaseConfigured) {
    return noContent();
  }

  try {
    await recordView(id);
  } catch (error) {
    // Logged, never surfaced: a lost view costs the broker one data point,
    // and nothing on the client's side depends on it.
    console.error("[selections] view not recorded", {
      id,
      error: error instanceof Error ? error.message : error,
    });
  }
  return noContent();
}
