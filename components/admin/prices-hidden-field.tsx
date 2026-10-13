"use client";

import { ui } from "./copy";

/** The office changes presentation without touching the saved price inputs.
 * Keep that consequence beside the switch, including when it is off. */
export function PricesHiddenField({ checked, disabled, onChange }: {
  checked: boolean; disabled?: boolean; onChange(value: boolean): void;
}) {
  return <div className="rounded-md border border-rule bg-surface-2/60 p-3">
    <label className="flex cursor-pointer items-center justify-between gap-3 text-[0.8rem] font-medium text-petrol">
      {ui.fieldPricesHidden}
      <input type="checkbox" role="switch" checked={checked}
        onChange={event => onChange(event.target.checked)}
        disabled={disabled} className="size-4 accent-brand-600" />
    </label>
    <p className="mt-2 text-[0.73rem] leading-relaxed text-petrol/70">{ui.fieldPricesHiddenHint}</p>
  </div>;
}
