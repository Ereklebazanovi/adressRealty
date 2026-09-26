import type { NextRequest } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase";
import { recordVipView } from "@/lib/firebase/vip-access-views";
import { VIP_ACCESS_ID_PATTERN } from "@/lib/vip";

/**
 * POST /api/vip-access/{id}/view - "the member opened their link".
 *
 * The selection view endpoint's rules, for its reasons: called by the
 * browser's `ViewBeacon`, never by the server render (a WhatsApp preview is
 * fetched by the broker's phone and must not count), and always 204 so the
 * endpoint cannot be used to find which ids exist.
 */
export const dynamic = "force-dynamic";

function noContent() {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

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
  ctx: RouteContext<"/api/vip-access/[id]/view">,
) {
  if (isForeignOrigin(request)) return new Response(null, { status: 403 });

  const { id } = await ctx.params;
  if (!VIP_ACCESS_ID_PATTERN.test(id) || !isFirebaseConfigured) return noContent();

  try {
    await recordVipView(id);
  } catch (error) {
    console.error("[vip-access] view not recorded", {
      id,
      error: error instanceof Error ? error.message : error,
    });
  }
  return noContent();
}
