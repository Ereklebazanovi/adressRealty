"use client";

import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Check } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import {
  LeadQualifiers,
  NO_QUALIFIERS,
  qualifierPayload,
  type LeadQualifierValues,
} from "./lead-qualifiers";
import { dict } from "@/lib/dictionary";
import type { Broker } from "@/lib/brokers";
import { useBrokers } from "./brokers-context";
import { BrokerAvatar } from "./broker-card";
import type { LeadInput, LeadPlacement, LeadProject } from "@/lib/leads";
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

/**
 * The call-back form.
 *
 * ## Why the site needs one at all
 *
 * Every route to the office was, until now, a WhatsApp link. That works for
 * the audience it was built for and fails quietly for everyone else: a buyer
 * at a desk, on a work machine, or unwilling to hand a WhatsApp identity to a
 * company they have not met. Those visitors left without leaving a trace —
 * they do not show up as a lost lead because they never became one.
 *
 * ## Why it posts rather than fires a beacon
 *
 * `useLeadCapture` deliberately ignores the response: a visitor already
 * halfway to WhatsApp must not be delayed, and a lost record there is only a
 * reporting gap. This is the opposite case. The conversation exists nowhere
 * else, the visitor is waiting to be told it arrived, and a silent failure
 * would be a lie told to their face. So it awaits the response and shows what
 * actually happened.
 *
 * ## Why the email is optional and the phone is not
 *
 * This used to read "a form asking for an email as well would convert worse,
 * and the broker's next action is a phone call". Both halves are still true,
 * which is why the address is asked for without being required: the call is
 * still what happens next, and nobody is turned away for leaving it blank.
 *
 * What changed is that there is now something to do with an address when one
 * is given. It arrives with a name, with its own consent tick, and with the
 * language the visitor was reading in - which is the one field the contact
 * book cannot work out for itself. A broker promotes the lead to a contact
 * from the pipeline in one click, every field already filled.
 */
export function LeadForm({
  placement,
  project = null,
  brokers: offered,
  className,
}: {
  placement: LeadPlacement;
  /** Attached on a project page, so the broker knows what the call is about. */
  project?: LeadProject | null;
  /**
   * Whom the visitor may ask for. A project page passes its own brokers;
   * everywhere else it is every active broker (`useBrokers`).
   */
  brokers?: Broker[];
  className?: string;
}) {
  const { t, locale } = useLocale();
  const everyone = useBrokers();
  const brokers = offered ?? everyone;
  // Optional and unselected: with nobody chosen, whoever is free calls.
  const [brokerId, setBrokerId] = useState<string | null>(null);
  const chosenBroker = brokers.find((entry) => entry.id === brokerId) ?? null;
  const { wa } = useSettings();
  const pathname = usePathname();
  const fieldId = useId();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  /*
   * Unticked, and never pre-ticked in any language.
   *
   * The only reason to store this flag is to be able to answer "did this
   * person agree?" a year from now. A box the visitor never touched answers
   * nothing, so a default of `true` would make the record worthless at the
   * exact moment it mattered.
   */
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState("");
  const [qualifiers, setQualifiers] =
    useState<LeadQualifierValues>(NO_QUALIFIERS);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = state === "sending";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    // Checked here as well as at the endpoint, so the visitor is told what is
    // missing without a round trip. The endpoint is what actually enforces it.
    // The three questions are not part of it: every one of them is optional.
    if (!name.trim() || !phone.trim()) {
      setError(t(dict.form.errorRequired));
      return;
    }

    setState("sending");
    setError(null);

    const payload: LeadInput = {
      channel: "form",
      placement,
      locale,
      path: pathname,
      project,
      name: name.trim(),
      phone: phone.trim(),
      // Sent as typed; the endpoint lowercases it and drops it if it is not
      // an address. A mistyped one must never cost the enquiry.
      email: email.trim() || null,
      consent,
      message: message.trim() || null,
      ...qualifierPayload(qualifiers),
      // The Georgian name, the office's language, whatever the visitor read.
      ...(chosenBroker
        ? { broker: { id: chosenBroker.id, name: chosenBroker.name.ka || t(chosenBroker.name) } }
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
      // No detail surfaced: the causes are a rejected write, a missing
      // configuration and a dead connection, and none of them is the
      // visitor's to act on. What they can act on is WhatsApp, which the
      // error offers.
      setState("idle");
      setError(t(dict.form.errorFailed));
    }
  }

  if (state === "sent") {
    return (
      <div className={cn("rounded-2xl border border-rule bg-surface p-6 sm:p-10", className)}>
        <span className="inline-flex size-11 items-center justify-center rounded-full border border-brand-600/30 bg-brand-600/10 text-brand-600">
          <Check className="size-5" />
        </span>
        <h3 className="mt-6 font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
          {t(dict.form.successTitle)}
        </h3>
        <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/75">
          {t(dict.form.successBody)}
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
      className={cn("rounded-2xl border border-rule bg-surface p-6 sm:p-10", className)}
    >
      <span className="eyebrow text-brand-600">{t(dict.form.eyebrow)}</span>
      <h3 className="mt-5 font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.9rem]">
        {t(dict.form.title)}
      </h3>
      <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/75">
        {t(dict.form.description)}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Field
          id={`${fieldId}-name`}
          label={t(dict.form.name)}
          value={name}
          onChange={setName}
          autoComplete="name"
          disabled={busy}
          required
        />
        <PhoneField
          id={`${fieldId}-phone`}
          label={t(dict.form.phone)}
          onChange={setPhone}
          locale={locale}
          disabled={busy}
        />
      </div>

      {/*
       * Directly under the number, because the first of them is about the
       * number: how to use it. Above the address, which is the one extra the
       * office may never need.
       */}
      {/* Who, before how: offered only while there is somebody to pick. */}
      {brokers.length > 1 && (
        <BrokerChoice
          brokers={brokers}
          chosen={brokerId}
          onChoose={setBrokerId}
          disabled={busy}
          className="mt-6"
        />
      )}

      <LeadQualifiers
        value={qualifiers}
        onChange={setQualifiers}
        disabled={busy}
        className="mt-6"
      />

      {/*
       * The address sits on its own row below the pair, not beside them.
       *
       * Name and phone are what the office acts on, and putting a third
       * control level with them would read as a third requirement. Alone
       * underneath, carrying its own "optional" in the label, it reads as
       * what it is: an extra the visitor may give.
       */}
      <div className="mt-5">
        <Field
          id={`${fieldId}-email`}
          label={t(dict.form.email)}
          value={email}
          onChange={setEmail}
          type="email"
          inputMode="email"
          autoComplete="email"
          disabled={busy}
        />
      </div>

      {/*
       * Revealed by the address rather than always present.
       *
       * A consent tick with nothing to consent to is noise on a form whose
       * job is to be short, and the endpoint ignores the flag without an
       * address anyway. It appears the moment there is something to agree to.
       */}
      {email.trim().length > 0 && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5">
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

      <div className="mt-4">
        <label
          htmlFor={`${fieldId}-message`}
          className="eyebrow block text-[0.625rem] text-petrol/70"
        >
          {t(dict.form.message)}
        </label>
        <textarea
          id={`${fieldId}-message`}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={3}
          maxLength={2000}
          disabled={busy}
          placeholder={t(dict.form.messageHint)}
          className="mt-2.5 w-full resize-y rounded-xl border border-rule bg-ivory px-4 py-3 text-[0.9rem] text-petrol transition-colors outline-none placeholder:text-petrol/70 focus:border-brand-600/50 disabled:opacity-60"
        />
      </div>

      {error && (
        <p role="alert" className="mt-5 text-[0.82rem] leading-relaxed text-brand-700">
          {error}
        </p>
      )}

      <div className="mt-7 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-brand-600 px-8 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:opacity-70 sm:w-auto"
        >
          {busy ? t(dict.form.sending) : t(dict.form.submit)}
        </button>

        <p className="text-[0.74rem] leading-relaxed text-petrol/70">
          {t(dict.form.note)}
        </p>
      </div>
    </form>
  );
}

/**
 * "Who should contact you?" - the brokers as chips with their faces, one
 * choosable, none chosen to begin with, and tapping the chosen one again
 * takes it back, like the questions below it.
 *
 * Offered only when there are two or more: with a single broker there is no
 * choice to make, and a lone chip reads as a question with one answer.
 */
function BrokerChoice({
  brokers,
  chosen,
  onChoose,
  disabled,
  className,
}: {
  brokers: Broker[];
  chosen: string | null;
  onChoose: (id: string | null) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useLocale();
  const labelId = useId();
  return (
    <fieldset disabled={disabled} aria-labelledby={labelId} className={className}>
      <span id={labelId} className="eyebrow block text-[0.625rem] text-petrol/70">
        {t(dict.brokers.choose)}
      </span>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {brokers.map((broker) => {
          const active = broker.id === chosen;
          return (
            <button
              key={broker.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChoose(active ? null : broker.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-[0.8rem] leading-none transition-colors duration-200 disabled:opacity-60",
                active
                  ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700"
                  : "border-rule bg-ivory text-petrol/80 hover:border-brand-600/40 hover:text-petrol",
              )}
            >
              <BrokerAvatar broker={broker} size={28} />
              {t(broker.name)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * A phone number, with the country picked rather than typed.
 *
 * The same fix as the panel's, for the same reason and a worse case: a
 * visitor in Baku types `50 123 45 67`, which is their whole number, and the
 * office receives nine digits that cannot be dialled or opened in WhatsApp.
 * Unlike a broker, the visitor is not there to be asked afterwards.
 *
 * The picker starts on the country that reads this language - see
 * `countryForLocale`. Guessing is acceptable here precisely because the guess
 * is on screen as a flag the visitor can change, which is the opposite of the
 * silent default the contact book refuses to make about language.
 *
 * Local rather than shared with `components/admin/phone-field.tsx`: that one
 * carries the panel's hints, counters and error slots, and none of it belongs
 * on a public form whose whole argument is that it asks for two things.
 *
 * Exported (2026-09-27) for the VIP form, which is drawn to the same metrics:
 * the tour form keeps its own copy because it lines up with `Select`.
 */
export function PhoneField({
  id,
  label,
  onChange,
  locale,
  disabled,
}: {
  id: string;
  label: string;
  /**
   * Uncontrolled, and that is the right shape here: the national part lives
   * in this component and only a *finished* number is reported up. A `value`
   * prop would have to be reconciled against a parent that is told "" for as
   * long as the number is incomplete, which is most of the time somebody is
   * typing one. To clear the field, remount it with a `key`.
   */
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
    // Half a number is reported as no number: the form's own check then says
    // "phone required", which is the accurate complaint.
    onChange(
      isNationalComplete(nextNational, nextCountry)
        ? toE164(nextNational, nextCountry)
        : "",
    );
  }

  return (
    <div>
      <label htmlFor={id} className="eyebrow block text-[0.625rem] text-petrol/70">
        {label}
      </label>
      <div
        className={cn(
          "mt-2.5 flex items-center gap-2 rounded-xl border bg-ivory px-3 transition-colors focus-within:border-brand-600/50",
          short ? "border-danger/50" : "border-rule",
          disabled && "opacity-60",
        )}
      >
        <select
          value={country.code}
          onChange={(event) => {
            const next = findCountry(event.target.value);
            setCountry(next);
            push(national, next);
          }}
          disabled={disabled}
          aria-label={label}
          className="shrink-0 cursor-pointer appearance-none bg-transparent py-3 text-[0.9rem] text-petrol outline-none"
        >
          {PHONE_COUNTRIES.map((row) => (
            <option key={row.code} value={row.code}>
              {row.flag} +{row.dial}
            </option>
          ))}
        </select>
        <span className="h-5 w-px shrink-0 bg-rule" />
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
          className="min-w-0 flex-1 bg-transparent py-3 text-[0.9rem] text-petrol outline-none placeholder:text-petrol/70"
        />
      </div>
    </div>
  );
}

/**
 * A labelled input.
 *
 * Local rather than shared with `components/admin/field.tsx`: that one carries
 * the panel's hints, error slots and monospace numerics, and none of it
 * belongs on a public form whose whole argument is that it asks for two
 * things. Two components that look alike and answer to different briefs is
 * the cheaper mistake here. Exported with `PhoneField`, for the VIP form.
 */
export function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  inputMode,
  autoComplete,
  disabled,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  inputMode?: "tel" | "text" | "email";
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="eyebrow block text-[0.625rem] text-petrol/70">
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
        required={required}
        maxLength={120}
        className="mt-2.5 w-full rounded-xl border border-rule bg-ivory px-4 py-3 text-[0.9rem] text-petrol transition-colors outline-none focus:border-brand-600/50 disabled:opacity-60"
      />
    </div>
  );
}
