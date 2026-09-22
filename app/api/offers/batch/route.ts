import { after } from "next/server";
import { bearerToken, verifyAdmin } from "@/lib/firebase/verify-admin";
import { readProjectBySlug } from "@/lib/firebase/projects-read";
import { readSiteSettings } from "@/lib/firebase/settings-read";
import { readContactsByIds, stampContactsSent } from "@/lib/firebase/contacts";
import { logOffer } from "@/lib/firebase/offers";
import { readSuppressed } from "@/lib/firebase/suppressions";
import { isEmailConfigured, sendEmailBatch, type OutgoingEmail } from "@/lib/email";
import { composeOffer } from "@/lib/offer-email";
import { MAX_BATCH } from "@/lib/contacts";
import {
  canUnsubscribe,
  unsubscribeHeaders,
  unsubscribeUrl,
} from "@/lib/unsubscribe";
import { isLocale, pick, type Locale } from "@/lib/i18n";

/**
 * POST /api/offers/batch — one project, one message, many people.
 *
 * Everything `/api/offers` refuses to do, it refuses here too: nothing before
 * `verifyAdmin`, no HTML from the browser, and the sender's identity taken
 * from the token. What this route adds is the handful of obligations that
 * appear the moment the same message goes to a group rather than a person.
 *
 *  - **Separate messages.** Fifty entries in one request, each addressed to
 *    one person. Never a `to` array, never BCC. Nobody learns who else was
 *    written to, and everybody reads it in their own language.
 *  - **An unsubscribe link, per recipient.** Refused outright if the
 *    deployment cannot sign one. Bulk mail without a way out is what turns
 *    into spam complaints, and spam complaints are what end a sending domain
 *    — taking the enquiry alerts down with it.
 *  - **A ceiling.** `MAX_BATCH`, and the free tier's whole daily allowance is
 *    only twice that, shared with those same alerts.
 *
 * The browser sends contact *ids*, never addresses. The addresses are read
 * back here, which is also where an unsubscribed contact is dropped — that
 * check belongs where it cannot be skipped by a stale screen.
 */

export const dynamic = "force-dynamic";

/** Fifty composed messages, one Resend call, one Firestore commit. */
export const maxDuration = 60;

const NOTE_LIMIT = 2000;

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

type Body = {
  contactIds?: unknown;
  projectSlug?: unknown;
  planIndex?: unknown;
  note?: unknown;
  /** The language for contacts that carry none. See `lib/contacts.ts`. */
  fallbackLocale?: unknown;
};

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin.ok) {
    return json({ ok: false, error: admin.error }, admin.status);
  }

  if (!isEmailConfigured()) {
    console.error("[offers/batch] RESEND_API_KEY is not set");
    return json({ ok: false, error: "Email is not configured." }, 503);
  }

  /*
   * Checked before anything is composed, not after.
   *
   * A group send without a working unsubscribe link is not a degraded send,
   * it is one that should not happen — so this fails loudly and early rather
   * than quietly dropping the footer and letting fifty messages go out
   * without it.
   */
  if (!canUnsubscribe()) {
    console.error("[offers/batch] UNSUBSCRIBE_SECRET is not set");
    return json(
      { ok: false, error: "Group sending is not configured.", code: "no_unsubscribe" },
      503,
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const contactIds = Array.isArray(body.contactIds)
    ? [...new Set(body.contactIds.filter((id): id is string => typeof id === "string" && id.length > 0))]
    : [];
  if (contactIds.length === 0) {
    return json({ ok: false, error: "No contacts selected." }, 400);
  }
  if (contactIds.length > MAX_BATCH) {
    return json(
      { ok: false, error: `At most ${MAX_BATCH} contacts per send.` },
      400,
    );
  }

  const slug = typeof body.projectSlug === "string" ? body.projectSlug.trim() : "";
  if (!slug) return json({ ok: false, error: "projectSlug is required." }, 400);

  const fallbackLocale: Locale =
    typeof body.fallbackLocale === "string" && isLocale(body.fallbackLocale)
      ? body.fallbackLocale
      : "en";

  const note =
    typeof body.note === "string" ? body.note.trim().slice(0, NOTE_LIMIT) : "";

  const project = await readProjectBySlug(slug, { fresh: true });
  if (!project) return json({ ok: false, error: "No such project." }, 404);

  const planIndex =
    typeof body.planIndex === "number" && Number.isInteger(body.planIndex)
      ? body.planIndex
      : -1;
  const plan =
    planIndex >= 0 && planIndex < project.plans.length
      ? project.plans[planIndex]
      : null;

  const idToken = bearerToken(request);

  let contacts;
  try {
    contacts = await readContactsByIds(contactIds, idToken);
  } catch (error) {
    console.error("[offers/batch] contact read failed", {
      error: error instanceof Error ? error.message : error,
      uid: admin.uid,
    });
    return json({ ok: false, error: "Could not read the contacts." }, 502);
  }

  /*
   * The last gate, and the only one that cannot be bypassed by an old screen.
   *
   * A contact who unsubscribed after the broker loaded the list is still
   * selected in that browser; this is where they stop being a recipient. The
   * count is reported back so the panel can say so rather than silently
   * sending to fewer people than the broker chose.
   */
  const subscribed = contacts.filter((contact) => !contact.unsubscribedAt);

  /*
   * And the ones this route has no way of reaching at all.
   *
   * Since the contact book started accepting a phone number instead of an
   * address, a selection can contain people who exist for WhatsApp and not
   * for email. The panel does not offer them here, but the panel is a screen
   * that can be stale, and `to: [null]` is not a mistake worth making against
   * a verified sending domain. They land in `skipped` with everyone else the
   * send could not reach.
   */
  const addressable = subscribed.filter(
    (contact): contact is typeof contact & { email: string } =>
      Boolean(contact.email),
  );

  /*
   * And the addresses the mail system itself has ruled out.
   *
   * A suppression is not the contact's decision, so it is not stored on the
   * contact: it is a bounce or a spam complaint reported by Resend, and it
   * has to survive a broker deleting the row and pasting the address back in
   * tomorrow. Checked here rather than in the panel because this is the last
   * point where it can still stop a message.
   */
  const suppressed = await readSuppressed(
    addressable.map((contact) => contact.email),
    idToken,
  );
  const sendable = addressable.filter(
    (contact) => !suppressed.has(contact.email),
  );

  const skipped = contactIds.length - sendable.length;

  if (sendable.length === 0) {
    return json(
      { ok: false, error: "None of the selected contacts can be written to.", skipped },
      400,
    );
  }

  const settings = await readSiteSettings().catch(() => null);
  const from =
    process.env.OFFER_FROM?.trim() || "Address Realty <info@adressrealty.com>";

  const messages: OutgoingEmail[] = sendable.map((contact) => {
    const locale = contact.locale ?? fallbackLocale;
    const { subject, html, text } = composeOffer({
      project,
      locale,
      plan,
      note,
      brokerName: admin.displayName ?? null,
      phone: settings?.phoneIntl ?? null,
      recipientName: contact.name,
      unsubscribeUrl: unsubscribeUrl(contact.id, locale),
    });

    return {
      from,
      to: [contact.email],
      ...(admin.email ? { replyTo: admin.email } : {}),
      subject,
      html,
      text,
      headers: unsubscribeHeaders(contact.id),
    };
  });

  let ids: string[];
  try {
    ids = await sendEmailBatch(messages);
  } catch (error) {
    console.error("[offers/batch] send failed", {
      error: error instanceof Error ? error.message : error,
      count: messages.length,
      slug,
      uid: admin.uid,
    });
    return json({ ok: false, error: "Could not send the offers." }, 502);
  }

  /*
   * Bookkeeping, after the response.
   *
   * The messages are gone; what is left is the record of them and the
   * `lastSentAt` column. Neither is worth making a broker wait for, and
   * neither may contradict a delivery that already happened — both swallow
   * their own failures.
   */
  after(async () => {
    await stampContactsSent(
      sendable.map((contact) => contact.id),
      idToken,
    );
    for (const [index, contact] of sendable.entries()) {
      await logOffer(
        {
          to: contact.email,
          projectSlug: project.slug,
          projectName: project.name,
          locale: contact.locale ?? fallbackLocale,
          planName: plan ? pick(plan.name, contact.locale ?? fallbackLocale) : null,
          hasNote: note.length > 0,
          sentBy: admin.uid,
          sentByEmail: admin.email,
          messageId: ids[index] ?? "",
        },
        idToken,
      );
    }
  });

  return json({ ok: true, sent: sendable.length, skipped }, 200);
}
