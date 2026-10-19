import type { Project, UnitPlan } from "./data";
import { localeUrl, pick, type Locale, type Localized } from "./i18n";
import { offerCopy, offerRows } from "./offer-email";
import { site } from "./site";
import { visitorPriceText, visitorProject } from "./project-prices";

/**
 * The same offer, as a chat message.
 *
 * WhatsApp is the agency's primary channel, so this is the form most clients
 * will actually read - but it is not the email with the markup taken off, and
 * treating it that way is how a broker ends up pasting a three-screen wall
 * into a conversation. Three things make it a different document:
 *
 *  - **It is short.** A chat message is read in one glance on a phone. The
 *    facts are cut to the head of the list and the link carries the rest;
 *    somebody who wants the handover date will tap it.
 *  - **It has no signature.** The message arrives *from the broker's own
 *    number*, with their name at the top of the thread. Signing it would be
 *    introducing yourself to someone looking at your face.
 *  - **It has to survive a URL.** The message travels as a query parameter,
 *    and Georgian percent-encodes to nine bytes a character - see `LIMIT`.
 *
 * Nothing here sends anything. `wa.me` opens a chat with the text already
 * typed and the broker presses send, which is also why this needs no quota,
 * no unsubscribe link and no confirmation step: there is no moment at which
 * the panel can write to somebody on its own.
 */

/**
 * How many of `offerRows` survive.
 *
 * That function already returns the facts in the order an investor asks for
 * them - price, area, price per m², yield - so this takes the head of the
 * list rather than naming fields over again. What falls off the end
 * (developer, handover, floor count) qualifies a decision rather than driving
 * one, and is one tap away in the link.
 */
const ROWS = 4;

/**
 * The most text a `wa.me` link may carry, in characters.
 *
 * Not a WhatsApp limit but a URL one, and the encoding is what makes it
 * bite: a Georgian or Russian character is three UTF-8 bytes, and percent
 * encoding spends three characters on each of them. So 900 characters of
 * Georgian is about 8,000 characters of URL, which is at the edge of what
 * browsers and the Android intent handler will carry.
 *
 * The broker's note is the only unbounded part of the message, so it is what
 * gets trimmed. Trimming it is visible: the panel previews exactly this text.
 */
export const WHATSAPP_LIMIT = 900;

export type WhatsappOfferInput = {
  project: Project;
  locale: Locale;
  /** The apartment the offer is about, when it is about one. */
  plan?: UnitPlan | null;
  /** The broker's own words, above the facts. Plain text. */
  note?: string | null;
  /** The recipient, when known. Turns the greeting into a personal one. */
  recipientName?: string | null;
  /** A VIP project has no public page: the member's personal link to it
   * goes here instead (the client page, 2026-10-19). */
  url?: string | null;
};

/**
 * Cut to length at a word, and say so.
 *
 * A note that ends mid-word reads as a bug in the message the client is
 * looking at; the ellipsis reads as an abridgement, which is what it is.
 */
export function clamp(value: string, max: number): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function composeWhatsappOffer({
  project,
  locale,
  plan = null,
  note = null,
  recipientName = null,
  url: personalUrl = null,
}: WhatsappOfferInput): string {
  project = visitorProject(project);
  if (project.pricesHidden && note) note = visitorPriceText(note, locale);
  const say = (value: Localized) => pick(value, locale);
  const url = personalUrl ?? localeUrl(site.url, locale, `projects/${project.slug}`);

  const who = recipientName?.trim() ?? "";
  const greeting = who
    ? say(offerCopy.greetingNamed).replace("{name}", who)
    : say(offerCopy.greeting);

  const facts = offerRows(project, locale, plan)
    .slice(0, ROWS)
    .map(({ label, value }) => `${label}: ${value}`);

  const highlight = say(project.highlight).trim();

  /*
   * Everything except the note, so the budget the note has left can be
   * measured rather than guessed at. `*…*` is WhatsApp's bold and is the one
   * piece of formatting used: a message with four emphasised things has none.
   */
  const fixed = [
    `*${project.name}*`,
    say(project.district),
    "",
    greeting,
    "",
    ...facts,
    ...(highlight ? ["", highlight] : []),
    "",
    url,
    "",
    say(offerCopy.disclaimer),
  ];

  const budget = WHATSAPP_LIMIT - fixed.join("\n").length - 1;
  const trimmedNote = note?.trim() ?? "";
  // Below about forty characters there is no room for a sentence, so the
  // standard opening goes in instead of a stub of the broker's own.
  const opening =
    trimmedNote && budget > 40
      ? clamp(trimmedNote, budget)
      : say(offerCopy.intro);

  return [...fixed.slice(0, 4), opening, ...fixed.slice(4)].join("\n");
}
