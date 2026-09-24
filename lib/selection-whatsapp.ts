import { pick, type Locale, type Localized } from "./i18n";
import { offerCopy } from "./offer-email";
import { clamp, WHATSAPP_LIMIT } from "./offer-whatsapp";

/**
 * The chat message that carries a selection link.
 *
 * Shorter than the single-project offer, and with one deliberate absence:
 * **no prices**. The message is the invitation and the page is the offer.
 * The page reads the price list live; a figure typed into the chat would be
 * frozen the moment it was sent, and the day the price list moved the client
 * would hold two numbers for one apartment - one of them in writing from the
 * broker. The apartments are named, so the client knows what the link is
 * before tapping it, and that is all the message has to do.
 *
 * Like the offer message it has no signature: it arrives from the broker's
 * own number, under their name.
 */

const t = (
  az: string,
  tr: string,
  en: string,
  ka: string,
  ru: string,
): Localized => ({ az, tr, en, ka, ru });

/** The opening line when the broker wrote none of their own. */
export const selectionWaCopy = {
  introOne: t(
    "Sizin üçün bir mənzil seçdik:",
    "Sizin için bir daire seçtik:",
    "We have picked an apartment for you:",
    "ერთი ბინა შეგირჩიეთ:",
    "Мы подобрали для вас квартиру:",
  ),
  introMany: t(
    "Sizin üçün bir neçə mənzil seçdik, hamısı bir səhifədədir:",
    "Sizin için birkaç daire seçtik, hepsi tek sayfada:",
    "We have picked a few apartments for you, all on one page:",
    "რამდენიმე ბინა შეგირჩიეთ, ყველა ერთ გვერდზეა:",
    "Мы подобрали для вас несколько квартир, все на одной странице:",
  ),
};

export type WhatsappSelectionInput = {
  locale: Locale;
  recipientName?: string | null;
  /** The broker's opening words. Trimmed to fit if it has to be. */
  intro?: string | null;
  /** One entry per apartment: project and apartment, already in `locale`. */
  apartments: { project: string; apartment: string }[];
  /** The selection's own URL. */
  link: string;
};

export function composeWhatsappSelection({
  locale,
  recipientName = null,
  intro = null,
  apartments,
  link,
}: WhatsappSelectionInput): string {
  const say = (value: Localized) => pick(value, locale);

  const who = recipientName?.trim() ?? "";
  const greeting = who
    ? say(offerCopy.greetingNamed).replace("{name}", who)
    : say(offerCopy.greeting);

  const list = apartments.map(
    ({ project, apartment }, index) =>
      `${index + 1}. *${project}*${apartment ? `, ${apartment}` : ""}`,
  );

  const fixed = [greeting, "", ...list, "", link];

  // The same budgeting as the offer message: measure what is fixed, give the
  // broker's words what is left, and fall back to the standard line when too
  // little is left for a sentence.
  const budget = WHATSAPP_LIMIT - fixed.join("\n").length - 2;
  const own = intro?.trim() ?? "";
  const opening =
    own && budget > 40
      ? clamp(own, budget)
      : say(apartments.length === 1 ? selectionWaCopy.introOne : selectionWaCopy.introMany);

  return [greeting, "", opening, "", ...list, "", link].join("\n");
}
