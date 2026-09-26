"use client";

import { useId, type Dispatch, type SetStateAction } from "react";
import { dict } from "@/lib/dictionary";
import type { Localized } from "@/lib/i18n";
import type {
  LeadBudget,
  LeadInput,
  LeadPreferredChannel,
  LeadPurpose,
} from "@/lib/leads";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * The three optional questions both public forms ask: how to reply, what the
 * apartment is for, and roughly how much.
 *
 * One component for the call-back form and the tour form, unlike the fields
 * above them, which each form draws to its own metrics. These are not fields
 * but choices, they look the same in both places, and a budget band that read
 * one way on the tour and another on the contact page would be two
 * vocabularies for the office to reconcile.
 *
 * Chips rather than selects. A select hides the answer until it is opened,
 * and on a phone that is a native wheel for a list of four; chips show every
 * option at a glance and take one tap. They are toggle buttons rather than
 * radios so a visitor who tapped by mistake can take the answer back: every
 * one of these is optional, and a radio group cannot return to "not said".
 */

export type LeadQualifierValues = {
  preferredChannel: LeadPreferredChannel | null;
  purpose: LeadPurpose | null;
  budget: LeadBudget | null;
};

export const NO_QUALIFIERS: LeadQualifierValues = {
  preferredChannel: null,
  purpose: null,
  budget: null,
};

/** Only what was chosen. An unanswered question is absent, never null. */
export function qualifierPayload(
  value: LeadQualifierValues,
): Pick<LeadInput, "preferredChannel" | "purpose" | "budget"> {
  return {
    ...(value.preferredChannel
      ? { preferredChannel: value.preferredChannel }
      : {}),
    ...(value.purpose ? { purpose: value.purpose } : {}),
    ...(value.budget ? { budget: value.budget } : {}),
  };
}

/*
 * Brand names are the same in every language, so only `call` is translated.
 * Written as `Localized` anyway so all four resolve the same way.
 */
const brand = (name: string): Localized => ({
  az: name,
  tr: name,
  en: name,
  ka: name,
  ru: name,
});

const CHANNELS: readonly { value: LeadPreferredChannel; label: Localized }[] = [
  { value: "call", label: dict.form.channelCall },
  { value: "whatsapp", label: brand("WhatsApp") },
  { value: "viber", label: brand("Viber") },
  { value: "telegram", label: brand("Telegram") },
];

const PURPOSES: readonly { value: LeadPurpose; label: Localized }[] = [
  { value: "residence", label: dict.form.purposeResidence },
  { value: "investment", label: dict.form.purposeInvestment },
];

const BUDGETS: readonly { value: LeadBudget; label: Localized }[] = [
  { value: "under_100k", label: dict.form.budgetUnder100k },
  { value: "100k_250k", label: dict.form.budget100kTo250k },
  { value: "250k_1m", label: dict.form.budget250kTo1m },
  { value: "1m_5m", label: dict.form.budget1mTo5m },
  { value: "over_5m", label: dict.form.budgetOver5m },
];

/**
 * A band by key - for the VIP cards, which show the band a project's
 * price falls in using exactly the words a visitor picked it by.
 */
export const BUDGET_LABEL = Object.fromEntries(
  BUDGETS.map((band) => [band.value, band.label]),
) as Record<LeadBudget, Localized>;

export function LeadQualifiers({
  value,
  onChange,
  disabled,
  className,
}: {
  value: LeadQualifierValues;
  /**
   * The form's own state setter, called with an updater. Each group changes
   * one key of the previous value rather than spreading the one this render
   * saw: two taps landing before a re-render would otherwise each write their
   * own key over a stale copy, and the first answer would silently vanish.
   */
  onChange: Dispatch<SetStateAction<LeadQualifierValues>>;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useLocale();

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <ChipGroup
        legend={t(dict.form.preferredChannel)}
        options={CHANNELS}
        pairs
        selected={value.preferredChannel}
        onSelect={(preferredChannel) =>
          onChange((prev) => ({ ...prev, preferredChannel }))
        }
        disabled={disabled}
      />
      <ChipGroup
        legend={t(dict.form.purpose)}
        options={PURPOSES}
        selected={value.purpose}
        onSelect={(purpose) => onChange((prev) => ({ ...prev, purpose }))}
        disabled={disabled}
      />
      <ChipGroup
        legend={t(dict.form.budget)}
        options={BUDGETS}
        selected={value.budget}
        onSelect={(budget) => onChange((prev) => ({ ...prev, budget }))}
        disabled={disabled}
      />
    </div>
  );
}

function ChipGroup<T extends string>({
  legend,
  options,
  pairs = false,
  selected,
  onSelect,
  disabled,
}: {
  legend: string;
  options: readonly { value: T; label: Localized }[];
  /**
   * Two to a row on a phone, one row from `sm` up. For the four channels:
   * left to wrap, English fits one row at 390px and Russian and Georgian
   * leave Telegram alone on a second, so the same question took a different
   * shape per language. A 2×2 grid is the same shape in all five.
   */
  pairs?: boolean;
  selected: T | null;
  /** Null when the visitor taps the chosen chip again to take it back. */
  onSelect: (value: T | null) => void;
  disabled?: boolean;
}) {
  const { t } = useLocale();
  const legendId = useId();

  return (
    <fieldset disabled={disabled} aria-labelledby={legendId}>
      {/* A `span` rather than `legend`: a legend's rendering box is a special
          case in every browser and will not take the eyebrow's metrics. */}
      <span id={legendId} className="eyebrow block text-[0.625rem] text-petrol/70">
        {legend}
      </span>
      <div
        className={cn(
          "mt-2.5 gap-2",
          pairs ? "grid grid-cols-2 sm:flex sm:flex-wrap" : "flex flex-wrap",
        )}
      >
        {options.map((option) => {
          const active = option.value === selected;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(active ? null : option.value)}
              className={cn(
                "rounded-full border px-3 py-2 text-[0.8rem] leading-none transition-colors duration-200 disabled:opacity-60",
                active
                  ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700"
                  : "border-rule bg-ivory text-petrol/80 hover:border-brand-600/40 hover:text-petrol",
              )}
            >
              {t(option.label)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
