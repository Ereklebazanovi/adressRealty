import type { NextRequest } from "next/server";
import { isFirebaseConfigured, missingFirebaseKeys } from "@/lib/firebase";
import { saveLead } from "@/lib/firebase/leads";
import { parseLeadInput, type LeadRecord } from "@/lib/leads";

/**
 * POST /api/leads — the click-to-lead endpoint.
 *
 * Every enquiry button on the site posts here before it hands the visitor to
 * WhatsApp or the dialler, so a lead is recorded even when the conversation
 * then happens entirely off-site. The browser sends it with `sendBeacon`, so
 * this handler must answer quickly and must never be on the critical path of
 * the navigation: the link opens whether or not the write succeeds.
 *
 * There is deliberately no `GET`. Leads are written through the public web,
 * read only through the authenticated admin panel — Next.js answers any other
 * verb with 405 on its own.
 */

/** No caching, no prerender: this is a side effect, not a document. */
export const dynamic = "force-dynamic";

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    // A stored lead is never a cacheable response, and some CDNs will happily
    // cache a 201 without being told otherwise.
    headers: { "cache-control": "no-store" },
  });
}

/**
 * Reject a cross-site post.
 *
 * Only checked when an `Origin` header is actually present, which is the case
 * for every browser beacon and `fetch`. It stops another site from filling the
 * leads table from a visitor's browser; it is not a substitute for App Check,
 * which is what will make the endpoint properly attested.
 */
function isForeignOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

/** Everything about the request the broker might want, and nothing more. */
function contextOf(request: NextRequest): LeadRecord["context"] {
  const headers = request.headers;
  return {
    // Set by the edge network. The raw IP is deliberately not stored — country
    // is what qualifies a lead, the address itself is only liability.
    country:
      headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry") ?? null,
    referer: headers.get("referer")?.slice(0, 512) ?? null,
    userAgent: headers.get("user-agent")?.slice(0, 512) ?? null,
  };
}

export async function POST(request: NextRequest) {
  if (isForeignOrigin(request)) {
    return json({ ok: false, error: "Cross-origin request rejected." }, 403);
  }

  if (!isFirebaseConfigured) {
    // A misconfigured deployment should say so out loud rather than silently
    // dropping enquiries — the site keeps working, the leads do not.
    console.error(
      `[leads] Firebase is not configured — missing: ${missingFirebaseKeys().join(", ")}`,
    );
    return json({ ok: false, error: "Lead storage is not configured." }, 503);
  }

  let body: unknown;
  try {
    // `sendBeacon` posts a Blob; the content type is set on our side, so this
    // arrives as ordinary JSON either way.
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const parsed = parseLeadInput(body);
  if (!parsed.ok) {
    return json({ ok: false, error: parsed.error }, 400);
  }

  try {
    const id = await saveLead(parsed.lead, contextOf(request));
    return json({ ok: true, id }, 201);
  } catch (error) {
    // Logged with the lead attached: a failed write is a lost client, so the
    // payload needs to survive in the platform logs to be recoverable by hand.
    console.error("[leads] write failed", {
      error: error instanceof Error ? error.message : error,
      lead: parsed.lead,
    });
    return json({ ok: false, error: "Could not store the lead." }, 502);
  }
}
