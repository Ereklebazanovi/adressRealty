"use client";

import { Info } from "lucide-react";
import {
  defaultLocale,
  locales,
  localeMeta,
  type Locale,
  type Localized,
} from "@/lib/i18n";
import { LOCALIZED_FIELDS, type ProjectDoc } from "@/lib/projects";
import { cn } from "@/lib/utils";
import { FieldHint, FieldLabel } from "./field";
import { Callout } from "./ui";
import { TranslateButton } from "./translate-button";
import { localeEndonym, ui } from "./copy";

/**
 * The five-language content editor.
 *
 * One switcher for the whole block rather than tabs on each field. Five
 * fields × five languages is twenty-five inputs; showing them all is
 * unusable, and a tab strip per field is five strips to keep in your head. A
 * single active language means the broker translates a project the way a
 * person actually does it — one language at a time, top to bottom. The
 * apartments panel above shares this same active language.
 *
 * Only Azerbaijani is required, and the strip says so twice: with the marker
 * on the AZ tab, and with the word "სავალდებულო" under it. The other four
 * carry "არასავალდებულო" for the same reason — a broker looking at five
 * identical tabs has no way to know that four of them are optional, and the
 * cost of not knowing is a project that waits a month for translations it
 * never needed. The fallback chain (az -> tr -> en) renders the Azerbaijani
 * wherever a language is empty, so a project can go live written once.
 */

type FieldSpec = {
  key: (typeof LOCALIZED_FIELDS)[number];
  label: string;
  hint?: string;
  rows: number;
};

const FIELDS: FieldSpec[] = [
  {
    /*
     * Also edited in the identity panel, and deliberately.
     *
     * That control is where the location is *chosen* — it suggests what the
     * portfolio already holds and fills all five languages from one click,
     * which is what keeps the visitor's filter from growing three rows for
     * one city. This is where a location nobody has entered before gets its
     * other four spellings written, beside the district it sits next to on
     * the page.
     */
    key: "location",
    label: "ლოკაცია (ქალაქი, დაბა, კურორტი)",
    hint: "საიტის ფილტრი სწორედ ამ სახელებისგან იკრიბება. იდენტობის ბლოკში არჩევა ხუთივე ენას ავსებს.",
    rows: 1,
  },
  {
    key: "district",
    label: "უბანი / მდებარეობა",
    hint: "მოკლედ - ბარათზე და შიდა გვერდზე სახელის ქვეშ ჩნდება.",
    rows: 2,
  },
  {
    key: "highlight",
    label: "მოკლე აღწერა (ბარათისთვის)",
    hint: "ერთი-ორი წინადადება მთავარ გვერდზე პროექტის ბარათში.",
    rows: 3,
  },
  {
    key: "about",
    label: "პროექტის შესახებ",
    hint: "შიდა გვერდის მთავარი აბზაცი.",
    rows: 5,
  },
  {
    key: "imageAlt",
    label: "მთავარი სურათის alt-ტექსტი",
    hint: "რას ხედავს ეკრანის წამკითხველი. SEO-სთვისაც.",
    rows: 2,
  },
];

export function LocalizedEditor({
  doc,
  active,
  onActiveChange,
  onChange,
  disabled = false,
}: {
  doc: ProjectDoc;
  active: Locale;
  onActiveChange: (locale: Locale) => void;
  onChange: (field: FieldSpec["key"], locale: Locale, value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      {/* Per-language progress, so an unfinished translation is visible from
          the strip instead of only after clicking into it. */}
      <div
        role="tablist"
        aria-label={ui.languages}
        className="flex flex-wrap gap-1.5"
      >
        {locales.map((locale) => {
          const filled = LOCALIZED_FIELDS.filter(
            (field) => doc[field][locale],
          ).length;
          const complete = filled === LOCALIZED_FIELDS.length;
          const isActive = locale === active;
          const isRequired = locale === defaultLocale;

          return (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onActiveChange(locale)}
              title={localeEndonym(locale)}
              className={cn(
                "flex min-w-18 flex-col items-start gap-1 rounded-md border px-2 py-1.5 text-left transition-colors",
                isActive
                  ? "border-brand-600/50 bg-brand-600/10"
                  : "border-rule bg-surface hover:border-petrol/30",
              )}
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "text-[0.74rem] font-semibold tracking-[0.06em]",
                    isActive ? "text-brand-700" : "text-petrol/80",
                  )}
                >
                  {localeMeta[locale].label}
                  {isRequired && <span className="text-danger">*</span>}
                </span>
                <span
                  className={cn(
                    "text-[0.7rem] tabular-nums",
                    complete
                      ? "text-[#15803d] dark:text-[#6ee7a0]"
                      : "text-petrol/45",
                  )}
                >
                  {filled}/{LOCALIZED_FIELDS.length}
                </span>
              </span>
              {/* The whole point of the strip: which of these five the broker
                  is allowed to leave alone. */}
              <span className="text-[0.62rem] leading-none text-petrol/50">
                {isRequired ? ui.localeRequired : ui.localeOptional}
              </span>
            </button>
          );
        })}
      </div>

      <Callout
        className="mt-2"
        icon={<Info className="size-3.5 text-brand-600" />}
      >
        {ui.localeFallbackNote}
      </Callout>

      {/*
       * Translating out of whatever language is open, not out of a fixed one.
       *
       * Which is the whole point: a broker writes the project once, in the
       * language they think in, and presses this. The five fields go together
       * because they are one piece of writing about one building — doing them
       * one at a time would be five presses for the same result.
       */}
      <div className="mt-3">
        <TranslateButton
          source={active}
          targets={LOCALIZED_FIELDS.map((field) => ({
            id: field,
            value: doc[field] as Localized,
          }))}
          onApply={(filled) => {
            for (const entry of filled) {
              onChange(entry.id as FieldSpec["key"], entry.locale, entry.text);
            }
          }}
          disabled={disabled}
        />
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {FIELDS.map((field) => {
          const value = (doc[field.key] as Localized)[active];
          const missingRequired = active === defaultLocale && !value;

          return (
            <label key={field.key} className="block">
              <FieldLabel
                required={active === defaultLocale}
                aside={
                  <span className="text-[0.68rem] tracking-[0.06em] text-petrol/45">
                    {localeMeta[active].label}
                  </span>
                }
              >
                {field.label}
              </FieldLabel>

              <textarea
                value={value}
                onChange={(event) =>
                  onChange(field.key, active, event.target.value)
                }
                rows={field.rows}
                disabled={disabled}
                // Resize is left on: an `about` paragraph is sometimes long
                // and there is no reason to make the broker scroll a 5-row box.
                className={cn(
                  "mt-1 w-full resize-y rounded-md border bg-surface px-2.5 py-2 text-[0.83rem] leading-relaxed text-petrol outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:opacity-55",
                  missingRequired ? "border-danger/50" : "border-rule",
                )}
              />

              {field.hint && <FieldHint>{field.hint}</FieldHint>}
            </label>
          );
        })}
      </div>
    </div>
  );
}
