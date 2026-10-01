"use client";

import { useState } from "react";
import type { Parking } from "@/lib/data";
import { parseParking } from "@/lib/projects";
import { Field } from "./field";
import { ui } from "./copy";

type Text = { spaces: string; areaSqm: string; priceUsd: string };

const textOf = (parking: Parking | null): Text => ({
  spaces: parking?.spaces ? String(parking.spaces) : "",
  areaSqm: parking?.areaSqm ? String(parking.areaSqm) : "",
  priceUsd: parking?.priceUsd ? String(parking.priceUsd) : "",
});

/**
 * Parking: three numbers, any of them may be left empty. The typed text is
 * kept here and the document gets what `parseParking` makes of it, the same
 * parser the site reads with - so "12,5" or a stray letter is not saved as
 * something the page would then drop. All three empty is no parking section.
 */
export function ParkingField({
  parking,
  onChange,
  disabled,
}: {
  parking: Parking | null;
  onChange: (parking: Parking | null) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(() => textOf(parking));

  const update = (key: keyof Text, value: string) => {
    const next = { ...text, [key]: value };
    setText(next);
    const number = (raw: string) => Number(raw.replace(",", ".").replace(/[\s$]/g, "")) || 0;
    onChange(parseParking({ spaces: number(next.spaces), areaSqm: number(next.areaSqm), priceUsd: number(next.priceUsd) }));
  };

  return (
    <div className="grid gap-3 rounded-md border border-rule bg-surface-2/60 p-3">
      <div>
        <p className="text-[0.82rem] font-medium text-petrol">{ui.parkingTitle}</p>
        <p className="mt-1 text-[0.75rem] leading-relaxed text-petrol/75">{ui.parkingHint}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label={ui.parkingSpaces}
          value={text.spaces}
          onChange={(value) => update("spaces", value)}
          inputMode="numeric"
          placeholder="207"
          disabled={disabled}
        />
        <Field
          label={ui.parkingArea}
          value={text.areaSqm}
          onChange={(value) => update("areaSqm", value)}
          inputMode="decimal"
          placeholder="12.5"
          disabled={disabled}
        />
        <Field
          label={ui.parkingPrice}
          value={text.priceUsd}
          onChange={(value) => update("priceUsd", value)}
          inputMode="numeric"
          placeholder="22000"
          disabled={disabled}
        />
      </div>
    </div>
  );
}
