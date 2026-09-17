"use client";

import { Plus } from "lucide-react";
import {
  ALL_IMAGE_KINDS,
  ALL_UNIT_TYPES,
  type GalleryImage,
  type UnitPlan,
} from "@/lib/projects";
import { formatAmount } from "@/lib/utils";
import { Field } from "./field";
import { RowRemove, SelectField, type Choice } from "./controls";
import { imageKindLabel, ui, unitLabel } from "./copy";

/**
 * The two array-valued fields.
 *
 * Both keep their order, because both are rendered in order: the plan tabs on
 * the project page follow `plans`, and the gallery follows `gallery`. So rows
 * are appended and removed, never sorted behind the broker's back.
 *
 * Numbers are held as strings while being typed — a numeric input bound to a
 * number cannot hold "12" on the way to "120" without the cursor fighting the
 * parse. They are coerced once, on save.
 */

const unitChoices: Choice[] = ALL_UNIT_TYPES.map((type) => ({
  value: type,
  label: unitLabel(type),
}));

const kindChoices: Choice[] = ALL_IMAGE_KINDS.map((kind) => ({
  value: kind,
  label: imageKindLabel(kind),
}));

/** A plan row as the form holds it. */
export type PlanDraft = { type: string; areaSqm: string; priceFromUsd: string };

export function planDraftsOf(plans: UnitPlan[]): PlanDraft[] {
  return plans.map((plan) => ({
    type: plan.type,
    areaSqm: String(plan.areaSqm),
    priceFromUsd: String(plan.priceFromUsd),
  }));
}

export function PlansEditor({
  rows,
  onChange,
  disabled = false,
}: {
  rows: PlanDraft[];
  onChange: (rows: PlanDraft[]) => void;
  disabled?: boolean;
}) {
  const set = (index: number, patch: Partial<PlanDraft>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div>
      {rows.length === 0 ? (
        <p className="text-[0.82rem] text-petrol/55">{ui.planEmpty}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((row, index) => (
            <div
              key={index}
              className="flex flex-wrap items-end gap-3 rounded-xl border border-rule bg-ivory/60 px-4 py-4 sm:flex-nowrap"
            >
              <SelectField
                label={ui.planType}
                value={row.type}
                choices={unitChoices}
                onChange={(value) => set(index, { type: value })}
                disabled={disabled}
                className="w-full sm:w-44"
              />
              <div className="w-full sm:w-32">
                <Field
                  label={ui.planArea}
                  value={row.areaSqm}
                  onChange={(value) => set(index, { areaSqm: value })}
                  inputMode="numeric"
                  placeholder="54"
                  disabled={disabled}
                />
              </div>
              <div className="w-full flex-1 sm:min-w-36">
                <Field
                  label={ui.planPrice}
                  value={row.priceFromUsd}
                  onChange={(value) => set(index, { priceFromUsd: value })}
                  inputMode="numeric"
                  placeholder="121000"
                  disabled={disabled}
                />
              </div>
              <div className="pb-0.5">
                <RowRemove
                  label={ui.remove}
                  disabled={disabled}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <AddRow
        label={ui.planAdd}
        disabled={disabled}
        onClick={() =>
          onChange([...rows, { type: "studio", areaSqm: "", priceFromUsd: "" }])
        }
      />
    </div>
  );
}

export function GalleryEditor({
  rows,
  onChange,
  disabled = false,
}: {
  rows: GalleryImage[];
  onChange: (rows: GalleryImage[]) => void;
  disabled?: boolean;
}) {
  const set = (index: number, patch: Partial<GalleryImage>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div>
      {rows.length === 0 ? (
        <p className="text-[0.82rem] text-petrol/55">{ui.galleryEmpty}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((row, index) => (
            <div
              key={index}
              className="flex flex-wrap items-end gap-3 rounded-xl border border-rule bg-ivory/60 px-4 py-4 sm:flex-nowrap"
            >
              <div className="w-full flex-1">
                <Field
                  label={`${ui.galleryUrl} ${index + 1}`}
                  value={row.src}
                  onChange={(value) => set(index, { src: value })}
                  placeholder="https://images.unsplash.com/photo-…"
                  disabled={disabled}
                />
              </div>
              <SelectField
                label={ui.galleryKind}
                value={row.kind}
                choices={kindChoices}
                onChange={(value) =>
                  set(index, { kind: value as GalleryImage["kind"] })
                }
                disabled={disabled}
                className="w-full sm:w-44"
              />
              <div className="pb-0.5">
                <RowRemove
                  label={ui.remove}
                  disabled={disabled}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <AddRow
        label={ui.galleryAdd}
        disabled={disabled}
        onClick={() => onChange([...rows, { src: "", kind: "exterior" }])}
      />
    </div>
  );
}

/**
 * What the plans imply, shown back.
 *
 * These three values used to be stored beside the plans and could disagree
 * with them. They are derived now, and showing them here is how the broker
 * sees that entering a cheaper unit moved the project's headline price.
 */
export function DerivedFromPlans({ rows }: { rows: PlanDraft[] }) {
  const prices = rows
    .map((row) => Number(row.priceFromUsd))
    .filter((value) => Number.isFinite(value) && value > 0);
  const areas = rows
    .map((row) => Number(row.areaSqm))
    .filter((value) => Number.isFinite(value) && value > 0);

  const dash = "—";

  return (
    <dl className="mt-6 grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-3">
      <Cell
        label={ui.derivedPrice}
        value={prices.length ? `$${formatAmount(Math.min(...prices))}` : dash}
      />
      <Cell
        label={ui.derivedMinArea}
        value={areas.length ? `${Math.min(...areas)} m²` : dash}
      />
      <Cell
        label={ui.derivedTypes}
        value={
          rows.length
            ? rows.map((row) => unitLabel(row.type)).join(" · ")
            : dash
        }
      />
    </dl>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-2 px-4 py-3.5">
      <dt className="eyebrow text-[0.6rem] text-petrol/60">{label}</dt>
      <dd className="mt-2 text-[0.88rem] text-petrol tabular-nums">{value}</dd>
    </div>
  );
}

function AddRow({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-4 inline-flex items-center gap-2 rounded-xl border border-dashed border-rule px-4 py-2.5 text-[0.8rem] text-petrol/70 transition-colors duration-300 hover:border-brand-600/40 hover:text-brand-700 disabled:opacity-50"
    >
      <Plus className="size-3.5" />
      {label}
    </button>
  );
}
