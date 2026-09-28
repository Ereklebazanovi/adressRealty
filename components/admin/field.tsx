"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One labelled input. Every text field in the panel is this component.
 *
 * The wrapper owns the field's ground, its border and its focus state, and
 * the `<input>` inside is transparent — which is what lets focus live on the
 * border and a ring outside it rather than on a ring floating over the
 * surface, and what lets an icon or a reveal button sit inside the well.
 *
 * 36px tall, which is the panel's one control height: a field, a select and
 * a button placed side by side line up without anybody tuning a padding.
 */

/** Shared by `Field`, `SelectField` and the location combobox. */
export const FIELD_SHELL =
  "flex h-9 items-center gap-2 rounded-md border bg-surface px-2.5 transition-colors focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/15";

export const FIELD_INPUT =
  "min-w-0 flex-1 bg-transparent text-[0.83rem] text-petrol outline-none placeholder:text-petrol/70 disabled:cursor-not-allowed";

/**
 * The label line above a control.
 *
 * Bold small text rather than a letter-spaced eyebrow: a Georgian word at
 * 0.18em tracking is both wider and harder to read, and a form holding
 * fifteen of them becomes fifteen banners with inputs between.
 *
 * A `<span>` unless `htmlFor` is given, because the usual caller — `Field`
 * below — already wraps the whole control in a `<label>`, and a label nested
 * in a label associates with neither.
 */
export function FieldLabel({
  children,
  required = false,
  aside,
  htmlFor,
  className,
}: {
  children: ReactNode;
  /** Renders the one marker the panel uses for "this cannot be empty". */
  required?: boolean;
  /** Right-aligned counter or note, e.g. "3/5". */
  aside?: ReactNode;
  /** Set only when the control is a sibling rather than a child. */
  htmlFor?: string;
  className?: string;
}) {
  const Tag = htmlFor ? "label" : "span";
  return (
    <Tag
      htmlFor={htmlFor}
      className={cn(
        "flex flex-wrap items-baseline justify-between gap-2 text-[0.75rem] leading-none font-medium text-petrol/85",
        className,
      )}
    >
      <span>
        {children}
        {required && <span className="ml-1 text-danger">*</span>}
      </span>
      {aside}
    </Tag>
  );
}

export function FieldHint({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 text-[0.72rem] leading-snug text-petrol/70">{children}</p>
  );
}

export function Field({
  label,
  hint,
  aside,
  icon,
  type = "text",
  value,
  onChange,
  autoComplete,
  disabled = false,
  required = false,
  invalid = false,
  inputMode,
  placeholder,
  trailing,
  className,
}: {
  label: string;
  /** A line under the field, for what a value is actually for. */
  hint?: string;
  /** Right-aligned note on the label line, e.g. where the value came from. */
  aside?: ReactNode;
  icon?: ReactNode;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
  /** Paints the border red. The message itself belongs under the field. */
  invalid?: boolean;
  inputMode?: "text" | "tel" | "email" | "decimal" | "numeric";
  placeholder?: string;
  /** A button inside the field, e.g. the password reveal toggle. */
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    // A wrapping `<label>`, so the caption is tied to the input without an id
    // having to be threaded through every call site.
    <label className={cn("block", className)}>
      <FieldLabel required={required} aside={aside}>
        {label}
      </FieldLabel>
      <span
        className={cn(
          "mt-1",
          FIELD_SHELL,
          invalid ? "border-danger/60" : "border-rule",
          disabled && "opacity-55",
        )}
      >
        {icon && <span className="shrink-0 text-petrol/70">{icon}</span>}
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={FIELD_INPUT}
        />
        {trailing}
      </span>
      {hint && <FieldHint>{hint}</FieldHint>}
    </label>
  );
}
