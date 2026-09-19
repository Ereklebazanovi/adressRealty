"use client";

import { motion } from "motion/react";
import { Info } from "lucide-react";
import { locales, localeMeta, type Locale, type Localized } from "@/lib/i18n";
import { LOCALIZED_FIELDS, type ProjectDoc } from "@/lib/projects";
import { cn } from "@/lib/utils";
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
 * Only Azerbaijani is required. The locale fallback chain (az -> tr -> en)
 * means a missing Russian district renders the Azerbaijani rather than an
 * empty node, so a project can go live before anyone has written the other
 * four — which is the difference between shipping this week and next month.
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
    rows: 6,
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
          the switcher instead of only after clicking into it. */}
      <div role="tablist" aria-label={ui.colLanguages} className="flex flex-wrap gap-2">
        {locales.map((locale) => {
          const filled = LOCALIZED_FIELDS.filter(
            (field) => doc[field][locale],
          ).length;
          const complete = filled === LOCALIZED_FIELDS.length;
          const isActive = locale === active;

          return (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onActiveChange(locale)}
              title={localeEndonym(locale)}
              className={cn(
                "relative rounded-xl border px-3.5 py-2 text-[0.78rem] transition-colors duration-300",
                isActive
                  ? "border-brand-600/45 text-brand-700"
                  : "border-rule text-petrol/70 hover:border-petrol/30 hover:text-petrol/90",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="locale-tab"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-brand-600/12"
                />
              )}
              <span className="relative flex items-center gap-2">
                <span className="tracking-[0.08em]">
                  {localeMeta[locale].label}
                </span>
                <span
                  className={cn(
                    "text-[0.7rem] tabular-nums",
                    complete ? "text-[#1a6b43] dark:text-[#7fe0b0]" : "text-petrol/45",
                  )}
                >
                  {filled}/{LOCALIZED_FIELDS.length}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 flex items-start gap-2.5 text-[0.74rem] leading-relaxed text-petrol/55">
        <Info className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        {ui.requiredAz}
      </p>

      <div className="mt-6 flex flex-col gap-6">
        {FIELDS.map((field) => {
          const value = (doc[field.key] as Localized)[active];
          const missingRequired = active === "az" && !value;

          return (
            <label key={field.key} className="block">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="eyebrow text-[0.625rem] text-petrol/70">
                  {field.label}
                  {active === "az" && (
                    <span className="ml-1.5 text-brand-600">*</span>
                  )}
                </span>
                <span className="text-[0.68rem] tracking-[0.08em] text-petrol/45">
                  {localeMeta[active].label}
                </span>
              </span>

              <textarea
                value={value}
                onChange={(event) =>
                  onChange(field.key, active, event.target.value)
                }
                rows={field.rows}
                disabled={disabled}
                // Resize is left on: an `about` paragraph is sometimes long
                // and there is no reason to make the broker scroll a 6-row box.
                className={cn(
                  "mt-2 w-full resize-y rounded-xl border bg-ivory px-3.5 py-3 text-[0.88rem] leading-relaxed text-petrol outline-none transition-colors duration-300 focus-within:border-brand-600/45 disabled:opacity-50",
                  missingRequired ? "border-brand-600/40" : "border-rule",
                )}
              />

              {field.hint && (
                <span className="mt-1.5 block text-[0.72rem] leading-relaxed text-petrol/55">
                  {field.hint}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}
