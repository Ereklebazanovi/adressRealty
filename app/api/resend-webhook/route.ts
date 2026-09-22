import { createHmac, timingSafeEqual } from "node:crypto";
import { isFirebaseConfigured } from "@/lib/firebase";
import { suppress } from "@/lib/firebase/suppressions";
import type { SuppressionReason } from "@/lib/suppressions";

/**
 * POST /api/resend-webhook — Resend telling us an address is dead.
 *
 * Without this, a list quietly rots. An address that bounces keeps being
 * written to on every send, forever, because nothing in the panel ever learns
 * otherwise - and a rising bounce rate is one of the two things that turns a
 * sending domain into a spam domain. The other is complaints, which arrive
 * here too.
 *
 * What it does is deliberately small: record the address as suppressed and
 * stop. It does not delete the contact or mark it unsubscribed, because those
 * are different facts. A person who unsubscribed chose to leave; an address
 * that bounced may be a typo the broker will fix tomorrow, and the contact row
 * is where they will fix it. The suppression is what stops the send in the
 * meantime, and it survives the row being deleted and re-pasted.
 *
 * ## Authentication
 *
 * Resend signs with Svix. The signature covers the raw body, so the body is
 * read as text and only parsed afterwards - re-serialising the parsed object
 * would change the bytes and fail every check.
 *
 * Unsigned, missigned and stale requests are refused identically. Anything
 * that gets through can only add a row saying "this hash must not be mailed",
 * which is the same bounded harm the unsubscribe endpoint already accepts.
 */

export const dynamic = "force-dynamic";

/** Svix's own window. Past this a replayed request is refused. */
const TOLERANCE_SECONDS = 5 * 60;

/** Resend event types worth acting on. Everything else is acknowledged. */
const ACTIONABLE: Record<string, SuppressionReason> = {
  "email.bounced": "bounced",
  "email.complained": "complained",
};

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/**
 * Svix signature verification, by hand.
 *
 * The `svix` package would do this, but it is a dependency for one HMAC and
 * a timestamp comparison, in a codebase that talks to Resend over `fetch` for
 * the same reason.
 */
function verify(
  rawBody: string,
  headers: Headers,
  secret: string,
): "ok" | "bad" | "stale" {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signature = headers.get("svix-signature");
  if (!id || !timestamp || !signature) return "bad";

  const sent = Number(timestamp);
  if (!Number.isFinite(sent)) return "bad";
  if (Math.abs(Date.now() / 1000 - sent) > TOLERANCE_SECONDS) return "stale";

  // `whsec_` prefixes a base64 key. Everything after it is the key material.
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");
  const expectedBuffer = Buffer.from(expected);

  /*
   * The header carries a space-separated list of `v<version>,<signature>`,
   * because Svix rotates keys by signing with both for a window. Any match is
   * a match.
   */
  for (const part of signature.split(" ")) {
    const [version, candidate] = part.split(",");
    if (version !== "v1" || !candidate) continue;
    const candidateBuffer = Buffer.from(candidate);
    if (
      candidateBuffer.length === expectedBuffer.length &&
      timingSafeEqual(candidateBuffer, expectedBuffer)
    ) {
      return "ok";
    }
  }
  return "bad";
}

type Event = {
  type?: unknown;
  data?: { to?: unknown } | null;
};

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim() ?? "";
  if (!secret) {
    // Not configured is not the same as forbidden, and the distinction is
    // worth a log line: a 401 here would look like a wrong secret rather than
    // an absent one.
    console.error("[resend-webhook] RESEND_WEBHOOK_SECRET is not set");
    return json({ ok: false, error: "Not configured." }, 503);
  }

  // Raw, and before anything else. The signature is over these exact bytes.
  const rawBody = await request.text();

  const check = verify(rawBody, request.headers, secret);
  if (check !== "ok") {
    console.error(`[resend-webhook] rejected: ${check}`);
    return json({ ok: false, error: "Invalid signature." }, 401);
  }

  let event: Event;
  try {
    event = JSON.parse(rawBody) as Event;
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const reason =
    typeof event.type === "string" ? ACTIONABLE[event.type] : undefined;
  if (!reason) {
    /*
     * Acknowledged, not refused.
     *
     * Resend sends deliveries, opens and delays down the same hook, and a
     * non-2xx would have it retry every one of them. Only the two events this
     * route exists for are acted on; the rest are read and dropped.
     */
    return json({ ok: true, ignored: true }, 200);
  }

  if (!isFirebaseConfigured) {
    console.error("[resend-webhook] Firebase is not configured");
    return json({ ok: false, error: "Not available." }, 503);
  }

  const recipients = Array.isArray(event.data?.to)
    ? event.data.to.filter((value): value is string => typeof value === "string")
    : [];

  // One event can name several recipients; each is its own suppression.
  // `suppress` swallows its own failures, so a bad row cannot make Resend
  // retry an event that was otherwise handled.
  for (const email of recipients) {
    await suppress(email, reason);
  }

  console.log(`[resend-webhook] ${reason}: ${recipients.length} suppressed`);
  return json({ ok: true, suppressed: recipients.length }, 200);
}
