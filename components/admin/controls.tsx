"use client";

import { Check } from "lucide-react";
import { locales, localeMeta, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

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
      <span className="eyebrow block text-[0.625rem] text-petrol/70">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        // `appearance-none` plus an inline chevron, so the control reads as
        // part of this design rather than as the operating system's.
        className="mt-2 w-full appearance-none rounded-xl border border-rule bg-ivory bg-[length:1.1rem] bg-[right_0.75rem_center] bg-no-repeat py-3 pr-10 pl-3.5 text-[0.88rem] text-petrol outline-none transition-colors duration-300 focus:border-brand-600/45 disabled:opacity-50"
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
      {hint && (
        <span className="mt-1.5 block text-[0.72rem] leading-relaxed text-petrol/55">
          {hint}
        </span>
      )}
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
      <p className="eyebrow text-[0.625rem] text-petrol/70">{label}</p>
      <div className="mt-3 flex flex-wrap gap-2">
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
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[0.78rem] transition-colors duration-300 disabled:opacity-50",
                active
                  ? "border-brand-600/45 bg-brand-600/10 text-brand-700"
                  : "border-rule text-petrol/70 hover:border-petrol/30 hover:text-petrol/90",
              )}
            >
              {active && <Check className="size-3 shrink-0" />}
              {option.label}
            </button>
          );
        })}
      </div>
      {hint && (
        <p className="mt-3 text-[0.72rem] leading-relaxed text-petrol/55">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * A bare five-language switcher, for a panel heading.
 *
 * The content panel has its own richer strip with a filled/total count per
 * language. This one exists for the apartments panel, which sits above that
 * strip and edits localized names too: sending the broker down the page to
 * change language and back up to type is not a workflow. Both drive the same
 * piece of state, so the two always agree.
 */
export function LocaleSwitch({
  active,
  onChange,
  disabled = false,
}: {
  active: Locale;
  onChange: (locale: Locale) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          onClick={() => onChange(locale)}
          disabled={disabled}
          aria-pressed={locale === active}
          className={cn(
            "rounded-lg border px-2.5 py-1 text-[0.7rem] tracking-[0.06em] transition-colors duration-300 disabled:opacity-50",
            locale === active
              ? "border-brand-600/45 bg-brand-600/10 text-brand-700"
              : "border-rule text-petrol/55 hover:border-petrol/30 hover:text-petrol/85",
          )}
        >
          {localeMeta[locale].label}
        </button>
      ))}
    </div>
  );
}

/** A framed block with an eyebrow heading — the editor's one layout unit. */
export function Panel({
  icon,
  title,
  aside,
  children,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="eyebrow flex items-center gap-2 text-petrol/70">
          {icon && <span className="text-brand-600">{icon}</span>}
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-4 rounded-2xl border border-rule bg-surface px-5 py-6 sm:px-7">
        {children}
      </div>
    </section>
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
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-rule text-petrol/55 transition-colors duration-300 hover:border-brand-600/40 hover:text-brand-700 disabled:opacity-40"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  );
}
