import { localeMeta } from "./i18n";
import type { LeadInput, LeadRecord } from "./leads";
import type { SelectionDoc } from "./selections";
import { sendEmail } from "./email";
import { site } from "./site";
/*
 * The panel's label map, not a second copy of it.
 *
 * The person who opens this email is the same broker who then opens the leads
 * table, and a placement that reads "ტურის ჯავშანი" in one place and
 * "tour_booking" in the other makes one lead look like two. `copy.ts` carries
 * no "use client" and imports `./ui` type-only — it was written to be legible
 * to server code, and this is server code.
 */
import {
  BUDGET_LABELS,
  PREFERRED_CHANNEL_LABELS,
  PURPOSE_LABELS,
  placementLabel,
} from "@/components/admin/copy";

/**
 * The new-lead alert.
 *
 * Georgian, like the panel and for the same reason: the public site is five
 * languages because its audience is five audiences, and this has one — the
 * brokers in the office.
 *
 * What the message is *for* is the next ten minutes. A broker reading it on a
 * phone should be able to dial without opening anything else, and should know
 * before dialling which language to open in. So the name, the number and the
 * visitor's language come first, and the panel link comes last.
 */

/** The address the office publishes. Overridden by `LEAD_ALERT_FROM`. */
const DEFAULT_FROM = "Address Realty <info@adressrealty.com>";

/**
 * Where the alert goes when nothing is configured.
 *
 * Deliberately the address printed on the site rather than a developer's
 * inbox — but note what that means as things stand: `adressrealty.com`
 * publishes no MX record, so `info@` is not a mailbox anywhere yet. Until it
 * is, `LEAD_ALERT_EMAIL` is not an optional refinement: unset, every alert
 * bounces and the office never learns it had a lead.
 */
const DEFAULT_TO = "info@adressrealty.com";

/** Brokers read the clock on the wall, not UTC. */
const TIMEZONE = "Asia/Tbilisi";

/**
 * Which leads are worth an interruption.
 *
 * `channel`, not `placement`, and the distinction is the whole rule. `form`
 * is the only channel where the visitor typed a name and a number and is now
 * waiting for the phone to ring. The other three are click-throughs: the
 * conversation has already opened in WhatsApp or the dialler, and an email
 * about it would arrive after the fact, several dozen times a day.
 *
 * Both forms on the site post as `form` — the contact form and the tour
 * booking — so this covers them without naming placements one at a time, and
 * without needing an edit the next time a form is added.
 */
export const deservesAlert = (lead: LeadInput) => lead.channel === "form";

/**
 * Recipients, comma-separated.
 *
 * A list rather than one address, because the office is more than one person
 * and which of them is on duty is not a thing a deploy should decide. Set it
 * in the Vercel dashboard and it takes effect on the next request.
 */
function recipients(): string[] {
  return (process.env.LEAD_ALERT_EMAIL ?? DEFAULT_TO)
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
}

/** The visitor wrote the name, the number and the message. None of it is markup. */
function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * A number the dialler will accept, from a number a person typed.
 *
 * The stored form is kept as written — an investor in Baku may have typed
 * +994, 0994 or a local form, and that is information. This is only the href.
 */
function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits}`;
}

function receivedAt(): string {
  return new Intl.DateTimeFormat("ka-GE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIMEZONE,
  }).format(new Date());
}

type Row = { label: string; value: string; href?: string };

/**
 * The lead, flattened into the order a broker reads it in.
 *
 * Empty fields are dropped rather than rendered blank: a click-through lead
 * carries no name, and a form lead may carry no project. A row that says
 * "პროექტი:" and nothing else costs a line of screen and answers nothing.
 */
function rowsOf(lead: LeadInput, context: LeadRecord["context"]): Row[] {
  const rows: Row[] = [];

  if (lead.name) rows.push({ label: "სახელი", value: lead.name });
  if (lead.phone) {
    rows.push({ label: "ტელეფონი", value: lead.phone, href: telHref(lead.phone) });
  }
  // Who is to call, before how: the visitor chose a person.
  if (lead.broker) rows.push({ label: "ბროკერი", value: lead.broker.name });
  // Under the number, because the first says how to use it. Same labels as
  // the leads table, so the email and the row read as one lead.
  if (lead.preferredChannel) {
    rows.push({
      label: "დაკავშირება",
      value: PREFERRED_CHANNEL_LABELS[lead.preferredChannel],
    });
  }
  if (lead.purpose) {
    rows.push({ label: "მიზანი", value: PURPOSE_LABELS[lead.purpose] });
  }
  if (lead.budget) {
    rows.push({ label: "ბიუჯეტი", value: BUDGET_LABELS[lead.budget] });
  }
  if (lead.email) {
    /*
     * Marked when the visitor agreed to be written to, because that is what
     * the broker needs to know before deciding what to do with it: an address
     * given so one floor plan can be sent is not an address that belongs in
     * the contact book. The tick is the only evidence of which it was.
     */
    rows.push({
      label: "ელ. ფოსტა",
      value: lead.consent ? `${lead.email} (თანხმობით)` : lead.email,
      href: `mailto:${lead.email}`,
    });
  }
  // Third, above everything about the property, because it decides who in the
  // office makes the call.
  rows.push({ label: "ენა", value: localeMeta[lead.locale].endonym });

  if (lead.project) {
    rows.push({
      label: "პროექტი",
      value: lead.project.location
        ? `${lead.project.name}, ${lead.project.location}`
        : lead.project.name,
    });
  }
  if (lead.unit) {
    rows.push({
      label: "ბინა",
      value: `${lead.unit.name} · ${lead.unit.areaSqm} მ² · $${lead.unit.priceFromUsd.toLocaleString("en-US")}-დან`,
    });
  }
  if (lead.tourPackage) {
    rows.push({ label: "ტურის პაკეტი", value: lead.tourPackage.name });
  }
  if (lead.message) rows.push({ label: "წერილი", value: lead.message });

  rows.push({ label: "საიდან", value: placementLabel(lead.placement) });
  rows.push({ label: "გვერდი", value: lead.path, href: `${site.url}${lead.path}` });
  if (context.country) rows.push({ label: "ქვეყანა", value: context.country });
  rows.push({ label: "დრო", value: receivedAt() });

  return rows;
}

/**
 * The subject line, which on a locked phone is the entire message.
 *
 * Name and number rather than "you have a new lead": the second tells a
 * broker only to go and look. A tour booking is called out by name because it
 * is a different ask answered by a different person — that visitor is
 * proposing to fly in, and the office has to reserve dates before it replies.
 *
 * A messenger the visitor asked for goes on the end, because it changes the
 * first thing the broker does: someone who wrote "Viber" is not to be rung.
 * A call, or no answer, adds nothing - calling is what happens anyway.
 */
function subjectOf(lead: LeadInput, saved: boolean): string {
  // A VIP payment leads the subject: it means money has moved and somebody
  // is waiting for their link, which outranks every other kind of request.
  const kind =
    lead.placement === "vip_paid"
      ? "VIP გადახდა - შეამოწმეთ გადარიცხვა"
      : lead.placement === "vip_request"
        ? "VIP წვდომის მოთხოვნა"
        : lead.placement === "tour_booking"
          ? "ტურის ჯავშანი"
          : "ახალი მოთხოვნა საიტიდან";
  const who = [lead.name, lead.phone].filter(Boolean).join(", ");
  const warning = saved ? "" : " (ბაზაში ვერ ჩაიწერა)";
  const via =
    lead.preferredChannel && lead.preferredChannel !== "call"
      ? ` · ${PREFERRED_CHANNEL_LABELS[lead.preferredChannel]}`
      : "";
  return `${kind}${warning}: ${who}${via}`;
}

/**
 * The warning that turns this mail from a notification into the record.
 *
 * Only rendered when the Firestore write failed, and it is the reason the
 * alert is sent on that path at all: the lead is not in the panel, nobody
 * will find it there tomorrow, and this message is the only surviving copy.
 */
const UNSAVED_NOTE =
  "ეს მოთხოვნა ბაზაში ვერ ჩაიწერა და პანელში არ გამოჩნდება. დაუკავშირდით კლიენტს ამ წერილის მიხედვით.";

function htmlOf(rows: Row[], saved: boolean): string {
  const cells = rows
    .map(({ label, value, href }) => {
      const shown = escape(value);
      const content = href
        ? `<a href="${escape(href)}" style="color:#111827;text-decoration:underline">${shown}</a>`
        : shown;
      return `<tr>
        <td style="padding:6px 16px 6px 0;color:#6b7280;font-size:13px;vertical-align:top;white-space:nowrap">${label}</td>
        <td style="padding:6px 0;color:#111827;font-size:15px;vertical-align:top">${content}</td>
      </tr>`;
    })
    .join("");

  const banner = saved
    ? ""
    : `<p style="margin:0 0 20px;padding:12px 14px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:14px;line-height:1.5">${UNSAVED_NOTE}</p>`;

  // Inline styles and a table, because that is still what mail clients agree
  // on. No web fonts either: Georgian renders from the system stack.
  return `<div style="margin:0;padding:24px;background:#f9fafb;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px">
    ${banner}
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${cells}</table>
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e5e7eb">
      <a href="${site.url}/admin" style="color:#6b7280;font-size:13px;text-decoration:underline">ბროკერის პანელი</a>
    </p>
  </div>
</div>`;
}

function textOf(rows: Row[], saved: boolean): string {
  // A web link keeps its address in the plain version, or a row whose value
  // is a caption ("შეთავაზებების სია") leaves the reader nowhere to go.
  // `tel:` and `mailto:` are left out: their value already is the number.
  const lines = rows.map(({ label, value, href }) =>
    href?.startsWith("http") && href !== value
      ? `${label}: ${value} (${href})`
      : `${label}: ${value}`,
  );
  return [
    ...(saved ? [] : [UNSAVED_NOTE, ""]),
    ...lines,
    "",
    `ბროკერის პანელი: ${site.url}/admin`,
  ].join("\n");
}

/**
 * Tell the office about one lead.
 *
 * `saved` is false when the Firestore write failed. The message is sent
 * either way — see `UNSAVED_NOTE`.
 *
 * Throws if the send fails, so the caller can log the lead alongside the
 * error. It is never the caller's job to let that reach the visitor.
 */
export async function sendLeadAlert(
  lead: LeadInput,
  context: LeadRecord["context"],
  saved: boolean,
): Promise<void> {
  const rows = rowsOf(lead, context);
  await sendEmail({
    from: process.env.LEAD_ALERT_FROM?.trim() || DEFAULT_FROM,
    to: recipients(),
    subject: subjectOf(lead, saved),
    html: htmlOf(rows, saved),
    text: textOf(rows, saved),
  });
}

/* --------------------------- the hot-client alert -------------------------- */

function formatWhen(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("ka-GE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIMEZONE,
  }).format(new Date(iso));
}

/**
 * A client opening their selection for the `HOT_VIEW_COUNT`th time.
 *
 * Same office, same inbox, same template as a new lead, because it asks the
 * reader for the same thing: pick up the phone. What it cannot carry is the
 * number. A selection holds no phone by design, and this runs from an
 * unauthenticated route that cannot read the contact book, so the link opens
 * the panel's list filtered to this client instead - the WhatsApp button is
 * on that row, one tap from the email.
 *
 * The subject avoids putting the name in a grammatical case: Georgian would
 * want "ალიევმა გახსნა", and a name typed by a broker cannot be declined
 * reliably by code.
 */
export async function sendHotSelectionAlert(
  selection: SelectionDoc,
  viewCount: number,
): Promise<void> {
  const name = selection.recipientName || "სახელის გარეშე";
  const panel = selection.contactId
    ? `${site.url}/admin/selections?contact=${encodeURIComponent(selection.contactId)}`
    : `${site.url}/admin/selections`;

  const rows: Row[] = [
    { label: "კლიენტი", value: name },
    { label: "ენა", value: localeMeta[selection.locale].endonym },
    ...selection.items.map((item) => ({
      label: "ბინა",
      value: `${item.snapshot.projectName} · ${item.snapshot.planName}`,
    })),
    { label: "გაიხსნა", value: `${viewCount}-ჯერ` },
  ];
  const first = formatWhen(selection.firstViewedAt);
  if (first) rows.push({ label: "პირველად", value: first });
  const created = formatWhen(selection.createdAt);
  if (created) rows.push({ label: "შეიქმნა", value: created });
  rows.push({ label: "პანელში", value: "შეთავაზებების სია", href: panel });

  await sendEmail({
    from: process.env.LEAD_ALERT_FROM?.trim() || DEFAULT_FROM,
    to: recipients(),
    subject: `ცხელი კლიენტი: ${name} - შეთავაზება გაიხსნა ${viewCount}-ჯერ`,
    html: htmlOf(rows, true),
    text: textOf(rows, true),
  });
}
