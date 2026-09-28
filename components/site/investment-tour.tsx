"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Check, Handshake, MapPinned, Scale } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { Section, SectionInner } from "@/components/ui/section";
import { Select, type SelectOption } from "@/components/ui/select";
import { dict } from "@/lib/dictionary";
import type { LeadInput } from "@/lib/leads";
import type { Locale } from "@/lib/i18n";
import {
  PHONE_COUNTRIES,
  countryForLocale,
  digitsOnly,
  findCountry,
  isNationalComplete,
  toE164,
  type PhoneCountry,
} from "@/lib/phone";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { TourPackages } from "./tour-packages";
import { PartnersStrip } from "./partners-strip";
import type { TourPackage } from "@/lib/tour-packages";
import type { Partner } from "@/lib/partners";
import {
  LeadQualifiers,
  NO_QUALIFIERS,
  qualifierPayload,
  type LeadQualifierValues,
} from "./lead-qualifiers";

/**
 * The investment tour: what it is, and a form to book one.
 *
 * ## Where it appears
 *
 * Twice. `/[locale]/tour` is the page an advertisement lands on, and it
 * carries the form. The home page carries the same three steps above the
 * contact plate, ending in a link here instead — a visitor who has read past
 * the portfolio and the FAQ has answered every objection the site knows how to
 * answer, and the next honest ask is a flight rather than another message.
 *
 * ## Why it sits above the contact section on the home page
 *
 * Descending intent. The tour asks the most and is offered first; the plate
 * below asks for a WhatsApp message and the form under that asks for a phone
 * number. A visitor who will not book a tour falls through to a smaller
 * commitment rather than to nothing.
 */
export function InvestmentTour({
  /**
   * The home page shows the steps and a way through to the route; the route
   * shows the steps and the form.
   *
   * Two places, one component, because the steps are the same argument in
   * both and a second copy of them would drift. What changes is only what
   * closes the section — a booking form, or a link to the page that has one.
   */
  withForm = true,
  /**
   * "h1" on /tour, where this is the page. On the home page the hero holds
   * the h1 and this stays one section among several.
   */
  headingAs = "h2",
  /**
   * The active packages (2026-09-27), on /tour only. None means the page as
   * it was before packages existed: the steps and the form.
   */
  packages = [],
  /** The bank-details PDF, when the office has uploaded one. */
  bankDetailsHref = null,
  /** The tour-type partners (2026-09-27), on /tour; none hides the line. */
  partners = [],
}: {
  withForm?: boolean;
  headingAs?: "h1" | "h2";
  packages?: TourPackage[];
  bankDetailsHref?: string | null;
  partners?: Partner[];
}) {
  const { t, locale } = useLocale();
  // Owned here, above both the cards and the form, so choosing a card is
  // choosing it in the form - one decision, not two.
  const [chosen, setChosen] = useState<string | null>(null);

  function choose(id: string) {
    setChosen(id);
    document.getElementById(FORM_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const steps = [
    {
      icon: Handshake,
      title: t(dict.tour.step1Title),
      body: t(dict.tour.step1Body),
    },
    {
      icon: MapPinned,
      title: t(dict.tour.step2Title),
      body: t(dict.tour.step2Body),
    },
    {
      icon: Scale,
      title: t(dict.tour.step3Title),
      body: t(dict.tour.step3Body),
    },
  ];

  return (
    /*
     * The top rule separates this section from the one above it on the home
     * page. On /tour nothing is above it but the header, whose own bottom
     * rule sat 25px higher - two hairlines stacked under the bar of an ad's
     * landing page.
     */
    <Section
      id="tour"
      bleed
      className={headingAs === "h1" ? undefined : "border-t border-rule"}
    >
      <SectionInner>
        <SectionHeading
          eyebrow={t(dict.tour.eyebrow)}
          title={t(dict.tour.title)}
          description={t(dict.tour.description)}
          as={headingAs}
        />

        {withForm && packages.length > 0 && (
          <TourPackages
            packages={packages}
            chosen={chosen}
            onChoose={choose}
            bankDetailsHref={bankDetailsHref}
          />
        )}

        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
          {/*
           * The three steps as a numbered spine.
           *
           * A rule down the left with the numerals sitting on it, rather than
           * three cards: the steps are one sequence in time, and a grid of
           * boxes would say they are three choices.
           */}
          <ol className="flex flex-col">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const last = index === steps.length - 1;

              return (
                <Reveal
                  key={step.title}
                  as="li"
                  delay={index}
                  className="grid grid-cols-[auto_1fr] gap-x-6"
                >
                  <div className="flex flex-col items-center">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-brand-600/30 bg-brand-600/10 text-brand-600">
                      <Icon className="size-[1.15rem]" />
                    </span>
                    {/* The line stops at the last step rather than running off
                        the bottom of the list. */}
                    {!last && <span className="w-px flex-1 bg-rule" />}
                  </div>

                  <div className={last ? "pb-0" : "pb-10"}>
                    <span className="eyebrow text-[0.625rem] tabular-nums text-petrol/70">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2.5 font-display text-[1.3rem] leading-snug text-petrol">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-[0.88rem] leading-relaxed text-petrol/70">
                      {step.body}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </ol>

          {withForm ? (
            <Reveal delay={1}>
              <div id={FORM_ID} className="scroll-mt-24">
                <TourForm packages={packages} chosen={chosen} onChoose={setChosen} />
              </div>
            </Reveal>
          ) : (
            /*
             * On the home page the section ends on a link rather than a form.
             * Four fields in the middle of a scroll is the wrong ask; the page
             * behind this link is where somebody has decided to read about a
             * tour, and the form belongs where the decision is.
             */
            <Reveal
              delay={1}
              className="flex flex-col justify-center rounded-2xl border border-rule bg-surface p-8 sm:p-10"
            >
              <h3 className="font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
                {t(dict.tour.formTitle)}
              </h3>
              <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/75">
                {t(dict.tour.formDescription)}
              </p>
              <Link
                href={`/${locale}/tour`}
                className="group mt-8 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-brand-600 px-8 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:w-auto sm:self-start"
              >
                {t(dict.tour.readMore)}
                <ArrowUpRight className="size-4 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </Reveal>
          )}
        </div>

        {withForm && <PartnersStrip partners={partners} heading="inline" />}
      </SectionInner>
    </Section>
  );
}

/** Where a chosen package scrolls to. */
const FORM_ID = "tour-form";

/** When the visitor means to come, as stored in the lead's message. */
type When = "soon" | "month" | "quarter" | "planning";

/**
 * The booking form.
 *
 * Not `LeadForm` with a flag. That component's whole argument is that it asks
 * for two things and converts because of it; this one asks for four, because
 * the office cannot answer a tour enquiry without knowing when and roughly how
 * much. Two forms holding different briefs is the cheaper mistake than one
 * form holding a mode — the same call `components/site/lead-form.tsx` makes
 * about not sharing the admin panel's field component.
 *
 * `when` is folded into `message` rather than sent as its own field. The
 * security rules gate the public create with `keys().hasOnly([…])` evaluated
 * against the *published* ruleset, so a new key rejects every tour booking
 * until somebody opens the Firebase console — and the broker reads it as a
 * sentence either way. See the note in `lib/leads.ts`.
 *
 * The budget used to be folded in the same way, in three bands of its own.
 * Since 2026-09-26 it is the shared `budget` field instead, asked through
 * `LeadQualifiers` with the call-back form's five bands: a figure the office
 * sorts by has to mean the same thing whichever form it came from, and the
 * old top band, "over $200K", filed a $3M buyer beside a $210K one.
 */
function TourForm({
  packages,
  chosen,
  onChoose,
}: {
  packages: TourPackage[];
  chosen: string | null;
  onChoose: (id: string | null) => void;
}) {
  const { t, locale } = useLocale();
  const { wa } = useSettings();
  const pathname = usePathname();
  const fieldId = useId();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [when, setWhen] = useState<When>("soon");
  const [qualifiers, setQualifiers] =
    useState<LeadQualifierValues>(NO_QUALIFIERS);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = state === "sending";
  const chosenPackage = packages.find((entry) => entry.id === chosen) ?? null;

  const packageOptions: readonly SelectOption[] = [
    { value: "", label: t(dict.tour.packageUndecided) },
    ...packages.map((entry) => ({ value: entry.id, label: t(entry.name) })),
  ];

  const whenOptions: readonly SelectOption[] = [
    { value: "soon", label: t(dict.tour.whenSoon) },
    { value: "month", label: t(dict.tour.whenMonth) },
    { value: "quarter", label: t(dict.tour.whenQuarter) },
    { value: "planning", label: t(dict.tour.whenPlanning) },
  ];

  const labelOf = (options: readonly SelectOption[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (!name.trim() || !phone.trim()) {
      setError(t(dict.form.errorRequired));
      return;
    }

    setState("sending");
    setError(null);

    /*
     * Composed in the visitor's own language, like the prefilled WhatsApp
     * text is. The row carries `locale`, so a broker reading "В ближайшие две
     * недели" knows why it is in Russian, and the labels are the same ones the
     * visitor clicked — no second vocabulary to keep in step.
     */
    const message = [
      `${t(dict.tour.eyebrow)}.`,
      `${t(dict.tour.whenLabel)}: ${labelOf(whenOptions, when)}.`,
    ].join(" ");

    const payload: LeadInput = {
      channel: "form",
      placement: "tour_booking",
      locale,
      path: pathname,
      name: name.trim(),
      phone: phone.trim(),
      // A tour booking is the enquiry most likely to need a written
      // itinerary sent back, so this form has more use for an address than
      // the call-back one does. Still optional: the office rings first.
      email: email.trim() || null,
      consent,
      message,
      ...qualifierPayload(qualifiers),
      // The package in Georgian, the office's language, whatever the visitor
      // read - see `LeadInput.tourPackage`.
      ...(chosenPackage
        ? {
            tourPackage: {
              id: chosenPackage.id,
              name: chosenPackage.name.ka || t(chosenPackage.name),
            },
          }
        : {}),
    };

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState("sent");
    } catch {
      setState("idle");
      setError(t(dict.form.errorFailed));
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded-2xl border border-rule bg-surface p-6 sm:p-10">
        <span className="inline-flex size-11 items-center justify-center rounded-full border border-brand-600/30 bg-brand-600/10 text-brand-600">
          <Check className="size-5" />
        </span>
        <h3 className="mt-6 font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
          {t(dict.form.successTitle)}
        </h3>
        <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/75">
          {t(dict.tour.successBody)}
        </p>
        <a
          href={wa(t(dict.contact.enquiry))}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-7 inline-flex items-center gap-2.5 text-[0.85rem] font-medium text-brand-700 transition-colors hover:text-brand-600"
        >
          <WhatsAppIcon className="size-4 shrink-0" />
          {t(dict.header.whatsappConsult)}
          <ArrowUpRight className="size-3.5" />
        </a>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-2xl border border-rule bg-surface p-6 sm:p-10"
    >
      <h3 className="font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
        {t(dict.tour.formTitle)}
      </h3>
      <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/75">
        {t(dict.tour.formDescription)}
      </p>

      {/*
       * Four fields of one shape.
       *
       * `Select` carries its label inside the control, so the two inputs do
       * too — the alternative was two fields labelled above the box beside two
       * labelled inside it, which is four boxes of two different heights and
       * reads as a form assembled from parts. The box is the bordered wrapper
       * in both cases; the input itself is transparent and unpadded.
       */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <TourField
          id={`${fieldId}-name`}
          label={t(dict.form.name)}
          value={name}
          onChange={setName}
          autoComplete="name"
          disabled={busy}
        />
        <TourPhoneField
          id={`${fieldId}-phone`}
          label={t(dict.form.phone)}
          onChange={setPhone}
          locale={locale}
          disabled={busy}
        />
        {/*
         * Full width under the pair, so it reads as an extra rather than as
         * a third thing being demanded. The label carries its own "optional".
         */}
        <TourField
          id={`${fieldId}-email`}
          label={t(dict.form.email)}
          value={email}
          onChange={setEmail}
          type="email"
          inputMode="email"
          autoComplete="email"
          disabled={busy}
          className="sm:col-span-2"
        />
        {/* Only when there is something to choose; chosen from a card above,
            it arrives here already set. */}
        {packages.length > 0 && (
          <div className="rounded-xl border border-rule bg-ivory sm:col-span-2">
            <Select
              label={t(dict.tour.packageLabel)}
              value={chosen ?? ""}
              options={packageOptions}
              onChange={(value) => onChoose(value || null)}
            />
          </div>
        )}
        {/* Full width now that the budget select beside it has become the
            chips below: half a row with nothing next to it reads as a gap. */}
        <div className="rounded-xl border border-rule bg-ivory sm:col-span-2">
          <Select
            label={t(dict.tour.whenLabel)}
            value={when}
            options={whenOptions}
            onChange={setWhen}
          />
        </div>
      </div>

      {/* Revealed by the address: a tick with nothing to consent to is noise. */}
      {email.trim().length > 0 && (
        <label className="mt-4 flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            disabled={busy}
            className="mt-0.5 size-4 shrink-0 accent-brand-600"
          />
          <span className="text-[0.8rem] leading-relaxed text-petrol/70">
            {t(dict.form.consent)}
          </span>
        </label>
      )}

      {/* Below the consent tick rather than between it and the address it
          belongs to. */}
      <LeadQualifiers
        value={qualifiers}
        onChange={setQualifiers}
        disabled={busy}
        className="mt-6"
      />

      {error && (
        <p
          role="alert"
          className="mt-5 text-[0.82rem] leading-relaxed text-brand-700"
        >
          {error}
        </p>
      )}

      <div className="mt-7 flex flex-col items-start gap-4">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-brand-600 px-8 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:opacity-70 sm:w-auto"
        >
          {busy ? t(dict.form.sending) : t(dict.tour.submit)}
        </button>

        <p className="text-[0.74rem] leading-relaxed text-petrol/70">
          {t(dict.form.note)}
        </p>
      </div>
    </form>
  );
}

/**
 * An input built to the metrics of `Select`'s trigger, so the two sit in one
 * grid without a seam: same padding, same label size, same value size.
 *
 * Local rather than shared with `lead-form.tsx`, whose field labels the box
 * from outside — that form has no select to match and no reason to change.
 * Two components that look alike and answer to different briefs is the cheaper
 * mistake, which is the call that file makes about the admin panel's field.
 */
/**
 * The same box, holding a country picker and a national number.
 *
 * A third copy of this markup, and deliberately: the logic all lives in
 * `lib/phone.ts` and what differs here is only the metrics `TourField` sets
 * to line up with `Select`. Sharing the markup would mean a component with
 * two layout modes, which is the mistake this file already declined to make
 * once above.
 *
 * What it prevents is worth the repetition. A visitor in Istanbul proposing
 * to fly to Georgia types `532 123 45 67`, the office receives ten digits
 * with no country, and nobody can ring them back to ask.
 */
function TourPhoneField({
  id,
  label,
  onChange,
  locale,
  disabled,
}: {
  id: string;
  label: string;
  /** Uncontrolled, for the reason given on `lead-form.tsx`'s `PhoneField`. */
  onChange: (e164: string) => void;
  locale: Locale;
  disabled?: boolean;
}) {
  const [country, setCountry] = useState<PhoneCountry>(() =>
    countryForLocale(locale),
  );
  const [national, setNational] = useState("");

  const short = national.length > 0 && !isNationalComplete(national, country);

  function push(nextNational: string, nextCountry: PhoneCountry) {
    onChange(
      isNationalComplete(nextNational, nextCountry)
        ? toE164(nextNational, nextCountry)
        : "",
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border bg-ivory px-4 py-2.5 transition-colors duration-300 focus-within:border-brand-600/50",
        short ? "border-danger/50" : "border-rule",
      )}
    >
      <label
        htmlFor={id}
        className="eyebrow block text-[0.625rem] text-petrol/70"
      >
        {label}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <select
          value={country.code}
          onChange={(event) => {
            const next = findCountry(event.target.value);
            setCountry(next);
            push(national, next);
          }}
          disabled={disabled}
          aria-label={label}
          className="shrink-0 cursor-pointer appearance-none bg-transparent text-[0.875rem] text-petrol outline-none disabled:opacity-60"
        >
          {PHONE_COUNTRIES.map((row) => (
            <option key={row.code} value={row.code}>
              {row.flag} +{row.dial}
            </option>
          ))}
        </select>
        <span className="h-4 w-px shrink-0 bg-rule" />
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={national}
          onChange={(event) => {
            const typed = digitsOnly(event.target.value).slice(
              0,
              country.digits[1],
            );
            setNational(typed);
            push(typed, country);
          }}
          disabled={disabled}
          placeholder={country.sample}
          className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-petrol outline-none placeholder:text-petrol/70 disabled:opacity-60"
        />
      </div>
    </div>
  );
}

function TourField({
  id,
  label,
  value,
  onChange,
  type = "text",
  inputMode,
  className,
  autoComplete,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  inputMode?: "tel" | "text" | "email";
  /** The email row spans both columns; everything else is half width. */
  className?: string;
  autoComplete?: string;
  disabled?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-rule bg-ivory px-4 py-2.5 transition-colors duration-300 focus-within:border-brand-600/50",
        className,
      )}
    >
      <label
        htmlFor={id}
        className="eyebrow block text-[0.625rem] text-petrol/70"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        maxLength={120}
        className="mt-1.5 w-full bg-transparent text-[0.875rem] text-petrol outline-none disabled:opacity-60"
      />
    </div>
  );
}
