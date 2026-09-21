"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import {
  defaultLocale,
  locales,
  localeMeta,
  type Locale,
  type Localized,
} from "@/lib/i18n";
import { slugifyLocation, type LocationOption } from "@/lib/locations";
import { cn } from "@/lib/utils";
import { FieldHint, FieldLabel, FIELD_INPUT, FIELD_SHELL } from "./field";
import { ui } from "./copy";

/**
 * Where the project is — typed, or picked from what the portfolio already has.
 *
 * The control this replaces was a `<select>` over two cities, and adding a
 * third meant a deploy. This one imposes nothing: whatever the broker types
 * is the location, and the site's filter is assembled from what they typed.
 *
 * The suggestions are the other half of that, and the reason this is a
 * combobox rather than a plain input. Free text across five languages and a
 * growing portfolio is how you end up with "Batumi", "batumi " and "ბათუმი"
 * as three separate rows in a visitor's filter. Choosing an existing location
 * copies its whole five-language name in one action, so the second project in
 * a place is spelled like the first — in Russian and Georgian too, which is
 * where a broker typing from memory would otherwise drift.
 *
 * One language at a time, and it is the form's language rather than a fixed
 * one. It used to be hard-wired to Azerbaijani, which is what the site
 * requires - but a Georgian broker opening a blank form was asked to write
 * Azerbaijani before anything else on the screen made sense, with no
 * explanation of why. The requirement has not moved; where you start has.
 * The counter beside the label says how many of the five are written, and
 * the texts panel below is where the rest get filled in.
 */
export function LocationField({
  value,
  locale,
  onChange,
  options,
  disabled = false,
  invalid = false,
}: {
  value: Localized;
  /** The form's active language - the one slot this box writes into. */
  locale: Locale;
  /**
   * Receives the whole map: typing changes the active language only, picking
   * a suggestion replaces all five at once.
   */
  onChange: (value: Localized) => void;
  /** Locations already in the portfolio, most-stocked first. */
  options: LocationOption[];
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const listId = useId();

  // Dismiss on an outside click. Blur alone would fire before the click on a
  // suggestion lands, which is the classic way a combobox eats its own pick.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const typed = value[locale];
  const query = typed.trim().toLowerCase();
  const typedKey = slugifyLocation(typed);
  const filled = locales.filter((other) => value[other]).length;

  /*
   * Matched on the transliterated key as well as on the visible text, so
   * typing "bat" finds a location entered only as "ბათუმი" and typing
   * "ბათ" finds one entered as "Batumi". An exact match is dropped: offering
   * the broker the thing they have already got is a row that does nothing.
   */
  const matches = options.filter((option) => {
    if (option.value === typedKey) return false;
    if (!query) return true;
    return (
      (typedKey && option.value.includes(typedKey)) ||
      locales.some((other) => option.label[other].toLowerCase().includes(query))
    );
  });

  return (
    <div ref={wrapRef}>
      <FieldLabel
        htmlFor={inputId}
        // The marker belongs to the language that cannot be left empty, not to
        // the box: standing in the Georgian slot, a red asterisk would be
        // claiming something the editor does not actually require.
        required={locale === defaultLocale}
        // Which slot is being typed into, and how many of the five are written
        // - both without opening the texts panel to find out. A pick from the
        // list below makes this 5/5 in one action.
        aside={
          <span className="flex items-baseline gap-1.5 text-[0.7rem] text-petrol/45">
            <span className="font-medium tracking-[0.06em] text-petrol/70">
              {localeMeta[locale].label}
            </span>
            <span className="tabular-nums">
              {filled}/{locales.length}
            </span>
          </span>
        }
      >
        {ui.fieldLocation}
      </FieldLabel>

      <div className="relative">
        <span
          className={cn(
            "mt-1",
            FIELD_SHELL,
            invalid ? "border-danger/60" : "border-rule",
          )}
        >
          <MapPin className="size-3.5 shrink-0 text-petrol/45" />
          <input
            id={inputId}
            type="text"
            value={typed}
            onChange={(event) => {
              onChange({ ...value, [locale]: event.target.value });
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Batumi"
            disabled={disabled}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
            className={FIELD_INPUT}
          />
        </span>

        {open && !disabled && matches.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            aria-label={ui.fieldLocationExisting}
            // Scrollable: a portfolio in twenty places must not push the
            // status field below it off the screen.
            className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-md border border-rule bg-surface py-1 shadow-[0_12px_28px_-14px_rgba(12,20,28,0.45)]"
          >
            {matches.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ ...option.label });
                    setOpen(false);
                  }}
                  className="flex w-full flex-col gap-0.5 px-3 py-1.5 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="text-[0.82rem] text-petrol">
                    {option.label[locale] ||
                      option.label.az ||
                      option.label.en ||
                      option.value}
                  </span>
                  {/* The other spellings, so it is visible that picking this
                      row fills in the Russian and the Georgian too. */}
                  <span className="text-[0.7rem] text-petrol/50">
                    {locales
                      .filter(
                        (other) => other !== locale && option.label[other],
                      )
                      .map(
                        (other) =>
                          `${localeMeta[other].label} ${option.label[other]}`,
                      )
                      .join(" · ") || ui.fieldLocationNew}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <FieldHint>{ui.fieldLocationHint}</FieldHint>
    </div>
  );
}
