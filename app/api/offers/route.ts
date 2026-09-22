import { after } from "next/server";
import { bearerToken, verifyAdmin } from "@/lib/firebase/verify-admin";
import { readProjectBySlug } from "@/lib/firebase/projects-read";
import { readSiteSettings } from "@/lib/firebase/settings-read";
import { logOffer } from "@/lib/firebase/offers";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { composeOffer } from "@/lib/offer-email";
import { isLocale, pick } from "@/lib/i18n";

/**
 * POST /api/offers — a broker emails one client one project.
 *
 * Two rules shape this handler, and both exist because the From line is
 * `info@adressrealty.com`. Anything able to reach this endpoint can send mail
 * wearing the agency's name, so:
 *
 *  1. **Nothing happens before `verifyAdmin`.** Not a project read, not a
 *     validation message that would confirm a slug exists. The same guard
 *     `/api/revalidate` and `/api/cloudinary/sign` use, for the same reason.
 *
 *  2. **The body may not contain the message.** It names a project, a
 *     language, optionally an apartment and a note — and the server reads the
 *     project itself and composes from it. Were the panel allowed to post
 *     ready-made HTML, a single borrowed session would turn the agency's
 *     verified domain into a way to send anything to anyone, and the domain
 *     reputation that the lead alerts depend on would go with it.
 *
 * The sender's identity is taken from the token too, never from the body:
 * a client that could name its own `Reply-To` could make a reply land
 * wherever it liked.
 *
 * This is transactional in character — one message, to one person who asked
 * for it, a few times a day — so it carries no unsubscribe header and needs
 * no separate sending subdomain. Both of those become required the day it is
 * used to write to a list instead.
 */

export const dynamic = "force-dynamic";

/** Room for the identity check, the project read, the send and the log. */
export const maxDuration = 30;

/** Long enough for a real message, short enough not to be a payload. */
const NOTE_LIMIT = 2000;

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/**
 * Deliberately shallow.
 *
 * Not a substitute for a real mailbox check, which does not exist short of
 * sending to it: this only catches the typo and the empty field, and Resend
 * rejects the rest. A pattern strict enough to be worth more than this would
 * start refusing addresses that work.
 */
function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 254;
}

type Body = {
  to?: unknown;
  projectSlug?: unknown;
  locale?: unknown;
  planIndex?: unknown;
  note?: unknown;
};

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) {
    return json({ ok: false, error: admin.error }, admin.status);
  }

  if (!isEmailConfigured()) {
    console.error("[offers] RESEND_API_KEY is not set");
    return json({ ok: false, error: "Email is not configured." }, 503);
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const to = typeof body.to === "string" ? body.to.trim() : "";
  if (!looksLikeEmail(to)) {
    return json({ ok: false, error: "A valid client address is required." }, 400);
  }

  const slug = typeof body.projectSlug === "string" ? body.projectSlug.trim() : "";
  if (!slug) {
    return json({ ok: false, error: "projectSlug is required." }, 400);
  }

  if (typeof body.locale !== "string" || !isLocale(body.locale)) {
    return json({ ok: false, error: "locale is not a supported language." }, 400);
  }
  const locale = body.locale;

  const note =
    typeof body.note === "string" ? body.note.trim().slice(0, NOTE_LIMIT) : "";

  /*
   * Read fresh, not from the cache the site renders off.
   *
   * This is the last point at which the agency can decline to put a price in
   * writing, so it should be looking at what is true now rather than at what
   * was true up to an hour ago. It also means a project withdrawn from the
   * portfolio stops being sendable immediately, rather than at the next
   * revalidation — the recipient would otherwise get a link to a 404.
   */
  const project = await readProjectBySlug(slug, { fresh: true });
  if (!project) {
    return json({ ok: false, error: "No such project." }, 404);
  }

  /*
   * An index into the plans as the server reads them now, not as the panel
   * read them when the page loaded. Out of range is treated as "no apartment"
   * rather than as an error: a plan deleted between composing and sending
   * should cost the offer its unit row, not the whole send.
   */
  const planIndex =
    typeof body.planIndex === "number" && Number.isInteger(body.planIndex)
      ? body.planIndex
      : -1;
  const plan =
    planIndex >= 0 && planIndex < project.plans.length
      ? project.plans[planIndex]
      : null;

  // The office line, so the signature carries a number the client can ring.
  // A failed read must not stop an offer: the signature simply omits it.
  const settings = await readSiteSettings().catch(() => null);

  const { subject, html, text } = composeOffer({
    project,
    locale,
    plan,
    note,
    brokerName: admin.displayName ?? null,
    phone: settings?.phoneIntl ?? null,
  });

  let messageId: string;
  try {
    messageId = await sendEmail({
      from: process.env.OFFER_FROM?.trim() || "Address Realty <info@adressrealty.com>",
      to: [to],
      // The broker's own inbox. `info@` is a From line, not a mailbox.
      ...(admin.email ? { replyTo: admin.email } : {}),
      subject,
      html,
      text,
    });
  } catch (error) {
    console.error("[offers] send failed", {
      error: error instanceof Error ? error.message : error,
      to,
      slug,
      uid: admin.uid,
    });
    return json({ ok: false, error: "Could not send the offer." }, 502);
  }

  /*
   * After the response: the message is already delivered and the broker is
   * waiting on a button. A slow Firestore write should not hold that up, and
   * a failed one must not contradict what the client has already received —
   * `logOffer` swallows its own errors for that reason.
   */
  const idToken = bearerToken(request);
  after(() =>
    logOffer(
      {
        to,
        projectSlug: project.slug,
        projectName: project.name,
        locale,
        planName: plan ? pick(plan.name, locale) : null,
        hasNote: note.length > 0,
        sentBy: admin.uid,
        sentByEmail: admin.email,
        messageId,
      },
      idToken,
    ),
  );

  return json({ ok: true, id: messageId }, 200);
}
