import { markUnsubscribed } from "@/lib/firebase/contacts";
import { isFirebaseConfigured } from "@/lib/firebase";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";

/**
 * POST /api/unsubscribe — a recipient leaving.
 *
 * Reached two ways, and the distinction is why this is a `POST` and why the
 * page at `/[locale]/unsubscribe` exists beside it. A mail client's own
 * unsubscribe button calls this directly with no body, which is exactly what
 * the `List-Unsubscribe-Post` header promises it may do. A person who clicks
 * the link in the footer lands on the page first and presses a button, which
 * posts here.
 *
 * What there deliberately is not is a `GET` that acts. Corporate mail
 * scanners and link checkers fetch every URL in a message before anyone sees
 * it; a `GET` that unsubscribed on sight would quietly remove people who
 * never clicked a thing, and nobody would ever find out why the list was
 * shrinking.
 *
 * No authentication, by necessity — the person leaving has no account. What
 * stands in for it is the signed token, checked here, and a security rule
 * narrow enough that the worst a forged request can do is stop mail the owner
 * of that address could have stopped anyway.
 */

export const dynamic = "force-dynamic";

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("c")?.trim() ?? "";
  const token = url.searchParams.get("t")?.trim() ?? "";

  if (!id || !token || !verifyUnsubscribeToken(id, token)) {
    // One message for a bad id, a bad token and a missing secret alike.
    // Distinguishing them would tell a prober which half to keep working on.
    return json({ ok: false, error: "This link is not valid." }, 400);
  }

  if (!isFirebaseConfigured) {
    console.error("[unsubscribe] Firebase is not configured");
    return json({ ok: false, error: "Not available." }, 503);
  }

  try {
    await markUnsubscribed(id);
  } catch (error) {
    /*
     * Logged with the id, because this is the one failure in the system that
     * a person is owed an answer about: they asked to be left alone and the
     * request did not land. If the rules have not been published, this is
     * where it shows up.
     */
    console.error("[unsubscribe] write failed", {
      error: error instanceof Error ? error.message : error,
      id,
    });
    return json({ ok: false, error: "Could not complete the request." }, 502);
  }

  return json({ ok: true }, 200);
}
