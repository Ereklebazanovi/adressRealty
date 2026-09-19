"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MapPin } from "lucide-react";
import { locales, localeMeta, type Localized } from "@/lib/i18n";
import { slugifyLocation, type LocationOption } from "@/lib/locations";
import { cn } from "@/lib/utils";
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
 * Only the Azerbaijani name is edited here. It is the one the editor requires
 * of every translatable field, and the panel already has a five-language
 * editor further down the form; a second one in the identity panel would be
 * two places to write the same thing.
 */
export function LocationField({
  value,
  onChange,
  options,
  disabled = false,
  invalid = false,
}: {
  value: Localized;
  /** Receives the whole map: a typed name changes `az`, a pick changes all five. */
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

  const typed = value.az;
  const query = typed.trim().toLowerCase();
  const typedKey = slugifyLocation(typed);
  const filled = locales.filter((locale) => value[locale]).length;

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
      locales.some((locale) => option.label[locale].toLowerCase().includes(query))
    );
  });

  return (
    <div ref={wrapRef}>
      <label
        htmlFor={inputId}
        className="eyebrow flex flex-wrap items-baseline justify-between gap-2 text-[0.625rem] text-petrol/70"
      >
        <span>
          {ui.fieldLocation}
          <span className="ml-1.5 text-brand-600">*</span>
        </span>
        {/* How many of the five are written, without opening the texts panel
            to find out. A pick from the list makes this 5/5 in one action. */}
        <span className="tabular-nums text-petrol/45">
          {filled}/{locales.length}
        </span>
      </label>

      <div className="relative">
        <span
          className={cn(
            "mt-2 flex items-center gap-2.5 rounded-xl border bg-ivory px-3.5 py-3 transition-colors duration-300 focus-within:border-brand-600/45",
            invalid ? "border-brand-600/40" : "border-rule",
          )}
        >
          <MapPin className="size-3.5 shrink-0 text-brand-600" />
          <input
            id={inputId}
            type="text"
            value={typed}
            onChange={(event) => {
              onChange({ ...value, az: event.target.value });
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
            className="min-w-0 flex-1 bg-transparent text-[0.88rem] text-petrol outline-none placeholder:text-petrol/40"
          />
        </span>

        <AnimatePresence>
          {open && !disabled && matches.length > 0 && (
            <motion.ul
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              id={listId}
              role="listbox"
              aria-label={ui.fieldLocationExisting}
              // Scrollable: a portfolio in twenty places must not push the
              // status field below it off the screen.
              className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-rule bg-surface py-1.5 shadow-[0_18px_40px_-22px_rgba(40,28,18,0.45)]"
            >
              {matches.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ ...option.label });
                      setOpen(false);
                    }}
                    className="flex w-full flex-col gap-1 px-4 py-2.5 text-left transition-colors duration-200 hover:bg-surface-2"
                  >
                    <span className="text-[0.85rem] text-petrol">
                      {option.label.az || option.label.en || option.value}
                    </span>
                    {/* The other spellings, so it is visible that picking this
                        row fills in the Russian and the Georgian too. */}
                    <span className="text-[0.7rem] text-petrol/50">
                      {locales
                        .filter(
                          (locale) => locale !== "az" && option.label[locale],
                        )
                        .map(
                          (locale) =>
                            `${localeMeta[locale].label} ${option.label[locale]}`,
                        )
                        .join(" · ") || ui.fieldLocationNew}
                    </span>
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-1.5 text-[0.72rem] leading-relaxed text-petrol/55">
        {ui.fieldLocationHint}
      </p>
    </div>
  );
}
