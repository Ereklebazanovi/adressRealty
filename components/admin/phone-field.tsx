"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import {
  PHONE_COUNTRIES,
  digitsOnly,
  findCountry,
  isNationalComplete,
  splitE164,
  toE164,
  type PhoneCountry,
} from "@/lib/phone";
import { FieldHint, FieldLabel, FIELD_SHELL } from "./field";

/**
 * A phone number, entered the way people actually know their own.
 *
 * Replaces a free-text field whose hint asked for the country code, which is
 * a request nobody is being careless about when they ignore it: a Georgian
 * broker types `555353820` because in Georgia that *is* the number. It stored
 * as nine digits, looked plausible, and built a `wa.me` link to nobody.
 *
 * So the country is a control rather than a reminder, and the national part
 * is checked against that country's real length. `555353820` under 🇬🇪 is
 * complete and becomes `995555353820`; the same digits under 🇹🇷, which uses
 * ten, are visibly short before anything is saved.
 *
 * The value handed up is always the full stored form - digits, no `+` - so a
 * caller never has to know a country was involved.
 */
export function PhoneField({
  label,
  hint,
  value,
  onChange,
  /** The country the picker starts on when `value` is empty. */
  defaultCountry,
  disabled = false,
  required = false,
  invalid = false,
  className,
}: {
  label: string;
  hint?: string;
  /** Digits only, no `+`. Empty for a blank field. */
  value: string;
  onChange: (e164: string) => void;
  defaultCountry?: PhoneCountry;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  const id = useId();

  /*
   * The country is local state seeded from the value, not derived from it on
   * every render. Deriving would fight the user: clearing the number would
   * snap the picker back to the default mid-edit, and a Turkish number typed
   * one digit at a time is a Georgian-length number on its way past nine.
   */
  const [country, setCountry] = useState<PhoneCountry>(
    () => (value ? splitE164(value).country : undefined) ?? defaultCountry ?? splitE164("").country,
  );
  const [national, setNational] = useState(
    () => (value ? splitE164(value).national : ""),
  );

  const complete = national.length > 0 && isNationalComplete(national, country);
  const short = national.length > 0 && !complete;

  function push(nextNational: string, nextCountry: PhoneCountry) {
    // An incomplete number is reported as empty rather than as a short one.
    // Callers ask "is there a number here?", and half of one is not a number
    // they should be able to save, link to, or count as an identity.
    onChange(
      isNationalComplete(nextNational, nextCountry)
        ? toE164(nextNational, nextCountry)
        : "",
    );
  }

  return (
    <label className={cn("block", className)} htmlFor={id}>
      <FieldLabel required={required} htmlFor={id}>
        {label}
      </FieldLabel>

      <div
        className={cn(
          "mt-1",
          FIELD_SHELL,
          invalid || short ? "border-danger" : "border-rule",
          disabled && "opacity-55",
        )}
      >
        {/*
         * A native select, not a custom menu. It is eight options, it has to
         * work with a thumb on a phone in the office, and the platform's own
         * picker is better at both than anything built here.
         */}
        <select
          value={country.code}
          onChange={(event) => {
            const next = findCountry(event.target.value);
            setCountry(next);
            push(national, next);
          }}
          disabled={disabled}
          aria-label={label}
          className="-ml-1 shrink-0 cursor-pointer appearance-none bg-transparent py-1 pr-1 text-[0.83rem] text-petrol outline-none disabled:cursor-not-allowed"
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
          autoComplete="off"
          value={national}
          onChange={(event) => {
            // Digits only on the way in: a pasted `+995 555 12 34 56` loses
            // its prefix to the picker rather than doubling it.
            const typed = digitsOnly(event.target.value).slice(
              0,
              country.digits[1],
            );
            setNational(typed);
            push(typed, country);
          }}
          disabled={disabled}
          placeholder={country.sample}
          className="min-w-0 flex-1 bg-transparent text-[0.83rem] text-petrol tabular-nums outline-none placeholder:text-petrol/70 disabled:cursor-not-allowed"
        />

        {/* The count, shown only while the number is unfinished. A complete
            number needs no commentary; an unfinished one needs to say how. */}
        {short && (
          <span className="shrink-0 text-[0.7rem] text-danger tabular-nums">
            {national.length}/{country.digits[1]}
          </span>
        )}
      </div>

      {hint && <FieldHint>{hint}</FieldHint>}
    </label>
  );
}
