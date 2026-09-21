"use client";

import { Check } from "lucide-react";
import { locales, localeMeta, sourceLocale, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FieldHint, FieldLabel, FIELD_SHELL } from "./field";
import { ui } from "./copy";

/**
 * The panel's small form controls.
 *
 * A native `<select>` is used here where the site deliberately does not. On
 * the site it could not be styled to match the surfaces; inside a settings
 * form it can be styled well enough, and it brings keyboard behaviour, mobile
 * pickers and screen-reader support for free. The one place that needed more
 * was the leads status column, where each option carries its own colour —
 * that got its own portal menu.
 */

export type Choice = { value: string; label: string };

export function SelectField({
  label,
  hint,
  value,
  choices,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  hint?: string;
  value: string;
  choices: readonly Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <FieldLabel>{label}</FieldLabel>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        // `appearance-none` plus an inline chevron, so the control reads as
        // part of this design rather than as the operating system's. The
        // shell classes are shared with `Field`, which is what keeps a select
        // and an input beside it exactly the same height.
        className={cn(
          FIELD_SHELL,
          "mt-1 w-full appearance-none border-rule bg-size-[1rem] bg-position-[right_0.6rem_center] bg-no-repeat pr-8 text-[0.83rem] text-petrol outline-none disabled:cursor-not-allowed disabled:opacity-55",
        )}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23708486' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
        }}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
      {hint && <FieldHint>{hint}</FieldHint>}
    </label>
  );
}

/**
 * A toggle grid for a set-valued field.
 *
 * The grid stays in one fixed order so an item is always findable, but the
 * *value* keeps the order things were added in — which is content, because
 * the amenity grid on the project page renders it as it comes. The row of
 * selected items underneath is there to make that order visible, since the
 * grid itself cannot show it.
 */
export function ChipToggles({
  label,
  hint,
  options,
  selected,
  onToggle,
  disabled = false,
}: {
  label: string;
  hint?: string;
  options: readonly Choice[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onToggle(option.value)}
              disabled={disabled}
              aria-pressed={active}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[0.75rem] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                active
                  ? "border-brand-600/50 bg-brand-600/10 text-brand-700"
                  : "border-rule bg-surface text-petrol/70 hover:border-petrol/30 hover:text-petrol",
              )}
            >
              {active && <Check className="size-3 shrink-0" />}
              {option.label}
            </button>
          );
        })}
      </div>
      {hint && <FieldHint>{hint}</FieldHint>}
    </div>
  );
}

/**
 * The five-language switcher, as a segmented control.
 *
 * Used twice on the project form — above the apartments, where the names are
 * localized, and above the texts panel. Both drive the same piece of state,
 * so a project is translated in one pass rather than in two switchers that
 * disagree.
 *
 * The source language carries the required marker here for the same reason it
 * does on a field: it is the only one of the five that cannot be left empty,
 * and the broker is choosing between them at exactly this control.
 */
export function LocaleSwitch({
  active,
  onChange,
  disabled = false,
  className,
}: {
  active: Locale;
  onChange: (locale: Locale) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ui.languages}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-rule bg-surface-2 p-0.5",
        className,
      )}
    >
      {locales.map((locale) => {
        const isActive = locale === active;
        const isRequired = locale === sourceLocale;
        return (
          <button
            key={locale}
            type="button"
            onClick={() => onChange(locale)}
            disabled={disabled}
            aria-pressed={isActive}
            title={`${localeMeta[locale].endonym} · ${
              isRequired ? ui.localeRequired : ui.localeOptional
            }`}
            className={cn(
              "inline-flex h-6 items-center gap-0.5 rounded px-2 text-[0.7rem] font-medium tracking-[0.04em] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              isActive
                ? "bg-surface text-petrol shadow-sm"
                : "text-petrol/55 hover:text-petrol/85",
            )}
          >
            {localeMeta[locale].label}
            {isRequired && <span className="text-danger">*</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Remove button for a row inside an array editor. */
export function RowRemove({
  onClick,
  label,
  disabled = false,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-rule bg-surface text-petrol/50 transition-colors hover:border-danger/45 hover:bg-danger/[0.06] hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  );
}
