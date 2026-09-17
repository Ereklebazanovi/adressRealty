"use client";

import type { ReactNode } from "react";

/**
 * One labelled input, shared by the login and settings forms.
 *
 * The wrapper owns the field's ground and its border, and the input inside is
 * transparent — which is what lets the focus state live on the border rather
 * than on a ring floating over the surface. Same reasoning as the site's
 * `ui/select.tsx`: native chrome cannot match these surfaces.
 */
export function Field({
  label,
  hint,
  icon,
  type = "text",
  value,
  onChange,
  autoComplete,
  disabled = false,
  required = false,
  inputMode,
  placeholder,
  trailing,
}: {
  label: string;
  /** A line under the field, for what a value is actually for. */
  hint?: string;
  icon?: ReactNode;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
  inputMode?: "text" | "tel" | "email" | "decimal" | "numeric";
  placeholder?: string;
  /** A button inside the field, e.g. the password reveal toggle. */
  trailing?: ReactNode;
}) {
  return (
    <label className="block">
      <span className="eyebrow block text-[0.625rem] text-petrol/70">
        {label}
      </span>
      <span className="mt-2 flex items-center gap-2.5 rounded-xl border border-rule bg-ivory px-3.5 py-3 transition-colors duration-300 focus-within:border-brand-600/45">
        {icon && <span className="shrink-0 text-brand-600">{icon}</span>}
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className="min-w-0 flex-1 bg-transparent text-[0.88rem] text-petrol outline-none placeholder:text-petrol/40"
        />
        {trailing}
      </span>
      {hint && (
        <span className="mt-1.5 block text-[0.72rem] leading-relaxed text-petrol/55">
          {hint}
        </span>
      )}
    </label>
  );
}
