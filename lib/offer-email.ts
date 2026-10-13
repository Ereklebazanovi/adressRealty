import { dict } from "./dictionary";
import type { Project, UnitPlan } from "./data";
import {
  formatHandover,
  localeUrl,
  pick,
  type Locale,
  type Localized,
} from "./i18n";
import { site } from "./site";
import { formatAmount } from "./utils";
import { visitorPlan, visitorPriceText, visitorProject } from "./project-prices";

/**
 * The direct offer: one project, one client, written by one broker.
 *
 * A pure function, and that is the whole design. The panel imports it to draw
 * the preview and `/api/offers` imports it to build what actually leaves, so
 * there is one template rather than two that drift. Nothing here reads the
 * network, the clock or `process.env`.
 *
 * What it is *not* is a campaign. There is no list, no unsubscribe token and
 * no tracking, because this goes to someone who asked for it, one at a time,
 * a few times a day. If that ever stops being true the message needs a
 * `List-Unsubscribe` header and a separate sending subdomain before it goes
 * out again — see the note in `.env.example`.
 */

/* --------------------------------- copy ---------------------------------- */

const t = (az: string, tr: string, en: string, ka: string, ru: string):
  Localized => ({ az, tr, en, ka, ru });

/**
 * Offer chrome, kept here rather than in `lib/dictionary.ts`.
 *
 * That file is the *site's* copy and is imported by every public page; these
 * strings are read by two routes and two panel screens. Labels that name the
 * same field in both places are reused from it below rather than written
 * twice, so a broker who renames "Est. ROI" on the site renames it here too.
 *
 * Exported because the WhatsApp offer is the same offer in a shorter form -
 * see `lib/offer-whatsapp.ts`. A second copy of five-language strings is how
 * a greeting ends up worded one way in an email and another in a chat.
 */
export const offerCopy = {
  subject: t(
    "{project} - investisiya təklifi",
    "{project} - yatırım teklifi",
    "{project} - investment offer",
    "{project} - საინვესტიციო შეთავაზება",
    "{project} - инвестиционное предложение",
  ),
  greeting: t("Salam,", "Merhaba,", "Hello,", "გამარჯობათ,", "Здравствуйте,"),
  /**
   * The greeting when the recipient's name is known. `{name}` is substituted.
   *
   * Separate from the bare form rather than assembled from it, because the
   * comma does not sit in the same place in every language and Georgian puts
   * the name in a case the bare greeting does not govern. Written out five
   * times is five short strings; assembled, it is five ways to be slightly
   * wrong in somebody's own name.
   */
  greetingNamed: t(
    "Salam, {name},",
    "Merhaba {name},",
    "Hello {name},",
    "გამარჯობათ, {name},",
    "Здравствуйте, {name},",
  ),
  /** The line above the unsubscribe link, only on a group send. */
  unsubscribeNote: t(
    "Bu məktubu Adress Realty-dən aldınız.",
    "Bu e-postayı Adress Realty'den aldınız.",
    "You received this message from Adress Realty.",
    "ეს წერილი მიიღეთ Adress Realty-სგან.",
    "Вы получили это письмо от Adress Realty.",
  ),
  unsubscribe: t(
    "Abunəlikdən çıxmaq",
    "Abonelikten çık",
    "Unsubscribe",
    "გამოწერის გაუქმება",
    "Отписаться",
  ),
  intro: t(
    "Maraqlandığınız layihənin təfərrüatlarını göndəririk.",
    "İlgilendiğiniz projenin detaylarını gönderiyoruz.",
    "Here are the details of the project you asked about.",
    "გიგზავნით იმ პროექტის დეტალებს, რომლითაც დაინტერესდით.",
    "Направляем детали проекта, которым вы интересовались.",
  ),
  /** Heading above the selected apartment's own row block. */
  apartment: t("Mənzil", "Daire", "Apartment", "ბინა", "Квартира"),
  priceFrom: t("Qiymət", "Fiyat", "Price from", "ფასი", "Цена от"),
  pricePerSqm: t("1 m² qiyməti", "m² fiyatı", "Price per m²", "1 მ² ფასი", "Цена за м²"),
  area: t("Sahə", "Alan", "Area", "ფართი", "Площадь"),
  /**
   * The square-metre mark, which is not `m²` everywhere.
   *
   * Georgian writes მ² and Russian м², both with their own letter rather than
   * the Latin m. The dictionary already spells it correctly in every template
   * that quotes an area; this is the same fact, stated where a bare number
   * needs a unit appended to it.
   */
  areaUnit: t("m²", "m²", "m²", "მ²", "м²"),
  viewProject: t(
    "Layihəyə baxın",
    "Projeyi görüntüleyin",
    "View the project",
    "იხილეთ პროექტი",
    "Посмотреть проект",
  ),
  signOff: t("Hörmətlə,", "Saygılarımızla,", "Kind regards,", "პატივისცემით,", "С уважением,"),
  tagline: t(
    "Gürcüstanda premium daşınmaz əmlak və investisiya",
    "Gürcistan'da premium gayrimenkul ve yatırım",
    "Premium real estate and investment in Georgia",
    "პრემიუმ უძრავი ქონება და ინვესტიცია საქართველოში",
    "Премиальная недвижимость и инвестиции в Грузии",
  ),
  /**
   * The disclaimer, and it is not boilerplate.
   *
   * A price in this message is a starting figure from a developer's current
   * list, and the client is reading it as an offer. Saying so in the message
   * is cheaper than arguing about it later.
   */
  disclaimer: t(
    "Qiymətlər göstərici xarakteri daşıyır və alış anında təsdiqlənir.",
    "Fiyatlar bilgilendirme amaçlıdır ve satın alma anında teyit edilir.",
    "Prices are indicative and confirmed at the time of purchase.",
    "ფასები საორიენტაციოა და ზუსტდება შეძენის მომენტში.",
    "Цены ориентировочные и уточняются в момент покупки.",
  ),
} as const;

/* -------------------------------- palette -------------------------------- */

/**
 * The logo's own colours, hard-coded and light-only.
 *
 * Mail clients do not agree on `prefers-color-scheme` and several rewrite
 * colours on their own in dark mode, so a message that tried to theme itself
 * would look wrong in more places than it looked right. These are the light
 * values from `app/globals.css`; they are the client's palette and are not
 * ours to improve.
 */
const INK = "#0e3a3e";
const GROUND = "#f7f4ef";
const ACCENT = "#a54c2a";
const RULE = "#e3ddd3";

/* ------------------------------- formatting ------------------------------ */

function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const usd = (value: number) => `$${formatAmount(value)}`;

/** `\n\n` to paragraphs, `\n` to breaks. A broker types prose, not markup. */
function paragraphs(note: string): string {
  return note
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${INK}">${escape(
          block,
        ).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

/* -------------------------------- content -------------------------------- */

export type OfferRow = { label: string; value: string };

/**
 * The facts, in the order an investor asks for them.
 *
 * Price first because it is the question; the yield second because it is the
 * reason this audience is buying at all. Handover and floors come last: they
 * qualify the decision rather than drive it.
 *
 * When a specific apartment is chosen its own area and price replace the
 * project's minimum, because the offer is then about that apartment and
 * quoting the building's cheapest unit beside it reads as a bait.
 */
export function offerRows(
  project: Project,
  locale: Locale,
  plan: UnitPlan | null,
): OfferRow[] {
  project = visitorProject(project);
  plan = plan ? visitorPlan(plan, project) : null;
  const rows: OfferRow[] = [];
  const say = (value: Localized) => pick(value, locale);

  const unit = say(offerCopy.areaUnit);

  if (plan) {
    rows.push({ label: say(offerCopy.apartment), value: say(plan.name) });
    rows.push({ label: say(offerCopy.area), value: `${plan.areaSqm} ${unit}` });
    rows.push({ label: say(offerCopy.priceFrom), value: plan.priceFromUsd > 0 ? usd(plan.priceFromUsd) : say(dict.card.priceOnRequest) });
  } else {
    rows.push({ label: say(offerCopy.priceFrom), value: project.priceUsd > 0 ? usd(project.priceUsd) : say(dict.card.priceOnRequest) });
    rows.push({ label: say(offerCopy.area), value: `${project.minAreaSqm} ${unit}` });
  }

  rows.push({
    label: say(offerCopy.pricePerSqm),
    value: project.pricePerSqmUsd > 0 ? usd(project.pricePerSqmUsd) : say(dict.card.priceOnRequest),
  });

  if (project.roi) {
    rows.push({
      label: say(dict.card.roiLabel),
      value: `${project.roi} / ${say(dict.card.roiPeriod)}`,
    });
  }

  rows.push({ label: say(dict.search.location), value: say(project.location) });
  rows.push({ label: say(dict.detail.developer), value: project.developer });

  rows.push({
    label: say(dict.detail.handoverLabel),
    value: project.handover
      ? formatHandover(say(dict.card.handover), project.handover)
      : say(dict.card.delivered),
  });

  if (project.floors > 0) {
    rows.push({ label: say(dict.detail.floors), value: String(project.floors) });
  }

  return rows;
}

export type OfferInput = {
  project: Project;
  locale: Locale;
  /** The apartment the offer is about, when it is about one. */
  plan?: UnitPlan | null;
  /** The broker's own words, above the facts. Plain text. */
  note?: string | null;
  /** Who is signing it. The broker's display name, or their address. */
  brokerName?: string | null;
  /** The office line, resolved from `settings/site` by the caller. */
  phone?: string | null;
  /** The recipient, when known. Turns the greeting into a personal one. */
  recipientName?: string | null;
  /**
   * The recipient's own unsubscribe link, on a group send only.
   *
   * Absent on a single offer and that is deliberate, not an omission: one
   * message to one person who asked for it is correspondence, and offering to
   * unsubscribe from a conversation reads as a form letter. The moment the
   * same message goes to a group it is bulk mail and this is required — see
   * `lib/unsubscribe.ts`.
   */
  unsubscribeUrl?: string | null;
};

export type ComposedEmail = { subject: string; html: string; text: string };

export function composeOffer({
  project,
  locale,
  plan = null,
  note = null,
  brokerName = null,
  phone = null,
  recipientName = null,
  unsubscribeUrl = null,
}: OfferInput): ComposedEmail {
  project = visitorProject(project);
  if (project.pricesHidden && note) note = visitorPriceText(note, locale);
  const say = (value: Localized) => pick(value, locale);
  const rows = offerRows(project, locale, plan);
  const url = localeUrl(site.url, locale, `projects/${project.slug}`);
  const trimmedNote = note?.trim() ?? "";

  const who = recipientName?.trim() ?? "";
  const greeting = who
    ? say(offerCopy.greetingNamed).replace("{name}", who)
    : say(offerCopy.greeting);

  const subject = say(offerCopy.subject).replace("{project}", project.name);

  const cells = rows
    .map(
      ({ label, value }) => `<tr>
          <td style="padding:9px 16px 9px 0;border-bottom:1px solid ${RULE};font-size:13px;color:${INK}99;vertical-align:top;white-space:nowrap">${escape(label)}</td>
          <td style="padding:9px 0;border-bottom:1px solid ${RULE};font-size:15px;color:${INK};font-weight:500;vertical-align:top;text-align:right">${escape(value)}</td>
        </tr>`,
    )
    .join("");

  // Images are blocked by default in a great many clients, so the message has
  // to read completely without this one. It carries no information that is not
  // also in the rows below it.
  const hero = project.image
    ? `<img src="${escape(project.image)}" alt="${escape(say(project.imageAlt))}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:8px 8px 0 0">`
    : "";

  const highlight = say(project.highlight);

  const html = `<div style="margin:0;padding:24px 12px;background:${GROUND};font-family:Georgia,'Times New Roman',serif">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background:#ffffff;border:1px solid ${RULE};border-radius:8px">
    <tr><td style="padding:0">${hero}</td></tr>
    <tr><td style="padding:28px 28px 24px">

      <p style="margin:0 0 4px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${ACCENT};font-family:Arial,Helvetica,sans-serif">Adress Realty</p>
      <h1 style="margin:0 0 2px;font-size:24px;line-height:1.25;color:${INK};font-weight:normal">${escape(project.name)}</h1>
      <p style="margin:0 0 20px;font-size:14px;color:${INK}99;font-family:Arial,Helvetica,sans-serif">${escape(say(project.district))}</p>

      <div style="font-family:Arial,Helvetica,sans-serif">
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${INK}">${escape(greeting)}</p>
        ${trimmedNote ? paragraphs(trimmedNote) : `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${INK}">${escape(say(offerCopy.intro))}</p>`}
      </div>

      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:22px 0 0;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif">${cells}</table>

      ${
        highlight
          ? `<p style="margin:20px 0 0;padding:14px 16px;background:${GROUND};border-left:3px solid ${ACCENT};font-size:14px;line-height:1.6;color:${INK};font-family:Arial,Helvetica,sans-serif">${escape(highlight)}</p>`
          : ""
      }

      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td style="border-radius:6px;background:${ACCENT}">
        <a href="${escape(url)}" style="display:inline-block;padding:12px 26px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none">${escape(say(offerCopy.viewProject))}</a>
      </td></tr></table>

      <div style="margin:28px 0 0;padding-top:20px;border-top:1px solid ${RULE};font-family:Arial,Helvetica,sans-serif">
        <p style="margin:0 0 3px;font-size:14px;color:${INK}">${escape(say(offerCopy.signOff))}</p>
        ${brokerName ? `<p style="margin:0 0 1px;font-size:14px;font-weight:600;color:${INK}">${escape(brokerName)}</p>` : ""}
        <p style="margin:0;font-size:13px;color:${INK}99">Adress Realty · ${escape(say(offerCopy.tagline))}</p>
        ${phone ? `<p style="margin:6px 0 0;font-size:13px;color:${INK}99">${escape(phone)}</p>` : ""}
        <p style="margin:2px 0 0;font-size:13px"><a href="${escape(site.url)}" style="color:${ACCENT};text-decoration:none">${escape(site.domain)}</a></p>
      </div>

    </td></tr>
  </table>
  <p style="max-width:600px;margin:14px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.5;color:${INK}80;text-align:center">${escape(say(offerCopy.disclaimer))}</p>${
    unsubscribeUrl
      ? `
  <p style="max-width:600px;margin:6px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.5;color:${INK}80;text-align:center">${escape(say(offerCopy.unsubscribeNote))} <a href="${escape(unsubscribeUrl)}" style="color:${INK}80">${escape(say(offerCopy.unsubscribe))}</a></p>`
      : ""
  }
</div>`;

  const text = [
    project.name,
    say(project.district),
    "",
    greeting,
    trimmedNote || say(offerCopy.intro),
    "",
    ...rows.map(({ label, value }) => `${label}: ${value}`),
    ...(highlight ? ["", highlight] : []),
    "",
    `${say(offerCopy.viewProject)}: ${url}`,
    "",
    say(offerCopy.signOff),
    ...(brokerName ? [brokerName] : []),
    `Adress Realty · ${say(offerCopy.tagline)}`,
    ...(phone ? [phone] : []),
    site.url,
    "",
    say(offerCopy.disclaimer),
    ...(unsubscribeUrl
      ? ["", `${say(offerCopy.unsubscribeNote)} ${say(offerCopy.unsubscribe)}: ${unsubscribeUrl}`]
      : []),
  ].join("\n");

  return { subject, html, text };
}
