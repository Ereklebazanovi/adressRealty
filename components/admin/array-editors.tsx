"use client";

import { AlertTriangle, Check, Info, Plus } from "lucide-react";
import {
  ALL_IMAGE_KINDS,
  ALL_PLAN_BADGES,
  headlineOf,
  newPlanId,
  parseLocalized,
  type GalleryImage,
  type UnitPlan,
} from "@/lib/projects";
import { locales, localeMeta, type Locale, type Localized } from "@/lib/i18n";
import { cn, formatAmount } from "@/lib/utils";
import { Field } from "./field";
import { ImageUpload } from "./image-upload";
import { ChipToggles, RowRemove, SelectField, type Choice } from "./controls";
import { TranslateButton } from "./translate-button";
import { imageKindLabel, planBadgeLabel, ui } from "./copy";

/**
 * The two array-valued fields.
 *
 * Both keep their order, because both are rendered in order: the apartment
 * cards on the project page follow `plans`, and the gallery follows
 * `gallery`. So rows are appended and removed, never sorted behind the
 * broker's back.
 *
 * Numbers are held as strings while being typed — a numeric input bound to a
 * number cannot hold "12" on the way to "120" without the cursor fighting the
 * parse. They are coerced once, on save.
 */

const badgeChoices: Choice[] = ALL_PLAN_BADGES.map((badge) => ({
  value: badge,
  label: planBadgeLabel(badge),
}));

const kindChoices: Choice[] = ALL_IMAGE_KINDS.map((kind) => ({
  value: kind,
  label: imageKindLabel(kind),
}));

/**
 * One apartment as the form holds it.
 *
 * `name` stays a full `Localized` rather than being flattened to the active
 * language: the editor shows one language at a time, and losing the other
 * four on every keystroke is exactly the bug that shape invites.
 */
export type PlanDraft = {
  /** Never empty on a draft: minted here, so every row saves with one. */
  id: string;
  name: Localized;
  boardPlan?: string;
  areaSqm: string;
  priceFromUsd: string;
  planImage: string;
  badges: string[];
  soldOut: boolean;
};

/**
 * The stored apartments as form rows.
 *
 * A row stored before ids existed arrives with an empty one, and gets it
 * here - so opening a project and saving it is enough to backfill it, with no
 * separate step for the broker to know about. Minted against the ids already
 * present, so a filled-in row cannot collide with a stored one.
 */
export function planDraftsOf(plans: UnitPlan[]): PlanDraft[] {
  const taken = new Set(plans.map((plan) => plan.id).filter(Boolean));
  return plans.map((plan) => {
    const id = plan.id || newPlanId(taken);
    taken.add(id);
    return {
      id,
      name: { ...plan.name },
      ...(plan.boardPlan ? { boardPlan: plan.boardPlan } : {}),
      areaSqm: String(plan.areaSqm),
      priceFromUsd: String(plan.priceFromUsd),
      planImage: plan.planImage,
      badges: [...plan.badges],
      soldOut: plan.soldOut,
    };
  });
}

/**
 * A row the broker has started that a save would quietly take away.
 *
 * `parsePlans` drops any apartment without both a size and a price, and that
 * is right - a blank row is not a layout. What was wrong was doing it in
 * silence: the row sat in the form looking finished, the save dropped it, and
 * the broker found out on the next reload, if at all. Returns the line to
 * print under the row, or `null` when there is nothing to say.
 */
function planRowProblem(row: PlanDraft): string | null {
  if (row.boardPlan) return null;
  // An untouched row is the one the "add" button just made. It is not a
  // mistake yet, so it says nothing.
  const started =
    locales.some((locale) => row.name[locale]) ||
    row.areaSqm.trim() !== "" ||
    row.priceFromUsd.trim() !== "" ||
    row.planImage !== "" ||
    row.badges.length > 0;
  if (!started) return null;

  // The same test `parsePlans` applies, so the warning and the drop cannot
  // disagree: a non-positive or unparseable figure is a missing one.
  const noArea = !(Number(row.areaSqm) > 0);
  const noPrice = !(Number(row.priceFromUsd) > 0);

  if (noArea && noPrice) return ui.planRowNeedsBoth;
  if (noArea) return ui.planRowNeedsArea;
  if (noPrice) return ui.planRowNeedsPrice;
  return null;
}

function blankPlanDraft(rows: PlanDraft[]): PlanDraft {
  return {
    id: newPlanId(new Set(rows.map((row) => row.id))),
    name: parseLocalized({}),
    areaSqm: "",
    priceFromUsd: "",
    planImage: "",
    badges: [],
    soldOut: false,
  };
}

/**
 * Any number of apartments, each with a name the broker writes.
 *
 * What this replaced was five fixed typology keys in a `<select>`, which is
 * why the villa schemes in the portfolio were all "3+1" and "penthouse". A
 * row is now a small card: a name in the language being edited, the two
 * figures, the developer's own drawing, and the chips.
 *
 * `locale` is the editor's single active language, shared with the texts
 * panel below — translating a project is done one language at a time, top to
 * bottom, and two independent switchers on one form would fight each other.
 */
export function PlansEditor({
  rows,
  onChange,
  locale,
  vip = false,
  disabled = false,
}: {
  rows: PlanDraft[];
  onChange: (rows: PlanDraft[]) => void;
  locale: Locale;
  vip?: boolean;
  disabled?: boolean;
}) {
  const set = (index: number, patch: Partial<PlanDraft>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const toggleBadge = (index: number, badge: string) => {
    const current = rows[index].badges;
    set(index, {
      // Appended rather than sorted, like the amenities: this order is the
      // order the chips render on the apartment card.
      badges: current.includes(badge)
        ? current.filter((entry) => entry !== badge)
        : [...current, badge],
    });
  };

  return (
    <div>
      {/* A plain line rather than a boxed callout: the panel header already
          carries one explanation, and two tinted blocks stacked before the
          first field is how a form starts reading as documentation. */}
      <p className="flex items-start gap-1.5 text-[0.72rem] leading-snug text-petrol/70">
        <Info className="mt-px size-3.5 shrink-0 text-petrol/45" />
        {ui.planLocaleNote}
      </p>

      {/* The names are the only localized thing in this panel, so this fills
          exactly them — and only once there is a row to fill. */}
      {rows.length > 0 && (
        <div className="mt-3">
          <TranslateButton
            label={ui.translatePlans}
            source={locale}
            targets={rows.map((row, index) => ({
              id: String(index),
              value: row.name,
            }))}
            onApply={(filled) => {
              // Applied as one write rather than one per name: `onChange`
              // replaces the whole array, so a loop of calls would each build
              // on the `rows` of this render and keep only the last.
              const next = rows.map((row) => ({
                ...row,
                name: { ...row.name },
              }));
              for (const entry of filled) {
                const index = Number(entry.id);
                if (Number.isInteger(index) && next[index]) {
                  next[index].name[entry.locale] = entry.text;
                }
              }
              onChange(next);
            }}
            disabled={disabled}
          />
        </div>
      )}

      {rows.length === 0 ? (
        <p className="mt-3 text-[0.8rem] text-petrol/70">{ui.planEmpty}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {rows.map((row, index) => {
            const problem = planRowProblem(row);
            return (
              <div
                // By id, which every row has from the moment it is added. Keyed
                // by index, removing a row handed the upload slot's own state
                // (an upload in flight, its error) to the row that moved up.
                key={row.id}
                className={cn(
                  "rounded-md border bg-surface-2/60 p-3",
                  problem ? "border-danger/40" : "border-rule",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.72rem] font-semibold text-petrol/70">
                    {ui.planNumber} {index + 1}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {/* Beside "remove" on purpose: selling a layout out is the
                        other way a row stops being for sale, and this one keeps
                        the row - and any link a client was sent to it. */}
                    <button
                      type="button"
                      onClick={() => set(index, { soldOut: !row.soldOut })}
                      disabled={disabled || Boolean(row.boardPlan)}
                      aria-pressed={row.soldOut}
                      className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[0.75rem] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        row.soldOut
                          ? "border-brand-600/50 bg-brand-600/10 text-brand-700"
                          : "border-rule bg-surface text-petrol/70 hover:border-petrol/30 hover:text-petrol",
                      )}
                    >
                      {row.soldOut && <Check className="size-3 shrink-0" />}
                      {ui.planSoldOut}
                    </button>
                    <RowRemove
                      label={ui.remove}
                      disabled={disabled || Boolean(row.boardPlan)}
                      onClick={() => onChange(rows.filter((_, i) => i !== index))}
                    />
                  </span>
                </div>

                <div className="mt-2.5 flex flex-col gap-3">
                  <Field
                    label={`${ui.planName} · ${localeMeta[locale].label}`}
                    hint={ui.planNameHint}
                    value={row.name[locale]}
                    onChange={(value) =>
                      set(index, { name: { ...row.name, [locale]: value } })
                    }
                    placeholder="Studiya"
                    disabled={disabled}
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label={ui.planArea}
                      value={row.areaSqm}
                      onChange={(value) => set(index, { areaSqm: value })}
                      inputMode="numeric"
                      placeholder="54"
                      disabled={disabled || Boolean(row.boardPlan)}
                    />
                    <Field
                      label={ui.planPrice}
                      value={row.priceFromUsd}
                      onChange={(value) => set(index, { priceFromUsd: value })}
                      inputMode="numeric"
                      placeholder="121000"
                      disabled={disabled || Boolean(row.boardPlan)}
                    />
                  </div>

                  {row.boardPlan && <p className="text-xs text-petrol/70">ფასი, ფართი და ხელმისაწვდომობა ბინების ცხრილიდან განახლდება. აქ შეცვალეთ სახელი და სურათი.</p>}

                  {/* The same upload slot the gallery uses. A plan arrives as a
                      PDF export or a JPEG from the developer, never as a URL. */}
                  <ImageUpload
                    label={ui.planImage}
                    vip={vip}
                    value={row.planImage}
                    aspect="wide"
                    disabled={disabled}
                    onUploaded={(image) => set(index, { planImage: image.url })}
                    onClear={() => set(index, { planImage: "" })}
                  />

                  <ChipToggles
                    label={ui.planBadges}
                    options={badgeChoices}
                    selected={row.badges}
                    onToggle={(badge) => toggleBadge(index, badge)}
                    disabled={disabled}
                  />
                </div>

                {/* Said on the row itself rather than collected into the
                    checklist at the top: which apartment is meant is the whole
                    of the information. */}
                {problem && (
                  <p className="mt-2.5 flex items-center gap-1.5 text-[0.72rem] text-danger">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    {problem}
                  </p>
                )}

                {/* What the toggle does on the site, said where it was
                    pressed: the headline price moving is not something a
                    broker would guess from a chip. */}
                {row.soldOut && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-[0.72rem] leading-snug text-petrol/70">
                    <Info className="mt-px size-3.5 shrink-0 text-petrol/45" />
                    {ui.planSoldOutNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AddRow
        label={ui.planAdd}
        disabled={disabled || rows.some((row) => Boolean(row.boardPlan))}
        onClick={() => onChange([...rows, blankPlanDraft(rows)])}
      />
    </div>
  );
}

/**
 * The gallery.
 *
 * Files, not URLs. The agency is handed photographs by developers, so asking
 * for a link was asking them to find somewhere to host it first — and a
 * pasted link from a host outside `next.config.ts` fails silently at render
 * time, which is the worst way for it to fail.
 *
 * Each row is an upload slot showing what is actually in it. The "add" button
 * takes several files at once, since a gallery arrives as a folder.
 */
export function GalleryEditor({
  rows,
  onChange,
  onAppend,
  vip = false,
  disabled = false,
}: {
  rows: GalleryImage[];
  onChange: (rows: GalleryImage[]) => void;
  /**
   * Add one image to the end.
   *
   * Separate from `onChange` because a batch upload resolves one file at a
   * time: `onChange([...rows, image])` would close over the `rows` of the
   * render that started the batch, so every file after the first would
   * overwrite the one before it. The parent applies this against current
   * state instead.
   */
  onAppend: (image: GalleryImage) => void;
  disabled?: boolean;
  vip?: boolean;
}) {
  const set = (index: number, patch: Partial<GalleryImage>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div>
      <p className="text-[0.74rem] leading-relaxed text-petrol/70">
        {ui.galleryOrderNote}
      </p>

      {rows.length === 0 ? (
        <p className="mt-2 text-[0.8rem] text-petrol/70">{ui.galleryEmpty}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          {rows.map((row, index) => (
            <ImageUpload
              // Indexed rather than keyed by src: a fresh row has no src yet,
              // and two rows can legitimately hold the same photograph.
              key={index}
              label={`${ui.galleryImage} ${index + 1}`}
              vip={vip}
              value={row.src}
              aspect="wide"
              disabled={disabled}
              onUploaded={(image) => set(index, { src: image.url })}
              onClear={() => onChange(rows.filter((_, i) => i !== index))}
            >
              {/* The kind lives inside the slot, beside the photograph it
                  describes — it is what the alt text is built from. */}
              <span className="min-w-36">
                <SelectField
                  label={ui.galleryKind}
                  value={row.kind}
                  choices={kindChoices}
                  onChange={(value) =>
                    set(index, { kind: value as GalleryImage["kind"] })
                  }
                  disabled={disabled}
                />
              </span>
            </ImageUpload>
          ))}
        </div>
      )}

      {/* Several files in one go: appended in the order the OS hands them
          over, which is the order they were selected. */}
      <div className="mt-3">
        <ImageUpload
          label={ui.galleryAdd}
          vip={vip}
          multiple
          aspect="wide"
          disabled={disabled}
          onUploaded={(image) => onAppend({ src: image.url, kind: "exterior" })}
        />
      </div>
    </div>
  );
}

/**
 * What the plans imply, shown back.
 *
 * These three values used to be stored beside the plans and could disagree
 * with them. They are derived now, and showing them here is how the broker
 * sees that entering a cheaper unit - or marking one sold - moved the
 * project's headline price.
 *
 * Through `headlineOf`, the function the site itself uses, and only over rows
 * `parsePlans` would keep (both figures above zero): a row the save is going
 * to drop cannot move a price the site will never print.
 */
export function DerivedFromPlans({
  rows,
  locale,
}: {
  rows: PlanDraft[];
  locale: Locale;
}) {
  const { priceUsd, minAreaSqm } = headlineOf(
    rows
      .map((row) => ({
        priceFromUsd: Number(row.priceFromUsd),
        areaSqm: Number(row.areaSqm),
        soldOut: row.soldOut,
        boardPlan: row.boardPlan,
      }))
      .filter((row) => (row.priceFromUsd > 0 || row.boardPlan) && row.areaSqm > 0),
  );

  // "Not yet" rather than a dash: a row of dashes in a box headed "calculated
  // automatically" reads as a calculation that failed, not as one waiting for
  // its first apartment.
  const dash = ui.derivedEmpty;

  return (
    <div className="mt-4">
      <p className="text-[0.72rem] font-medium text-petrol/70">
        {ui.derivedHeading} · {ui.derivedFromPlans}
      </p>
      <dl className="mt-1.5 grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-3">
        <Cell
          label={ui.derivedPrice}
          value={priceUsd ? `$${formatAmount(priceUsd)}` : dash}
        />
        <Cell
          label={ui.derivedMinArea}
          value={minAreaSqm ? `${minAreaSqm} m²` : dash}
        />
        <Cell
          label={ui.derivedTypes}
          // Read back in the language being edited, which is also how the
          // missing name in that language shows up as a gap rather than as a
          // silent fallback to Azerbaijani.
          value={
            rows.length
              ? rows.map((row) => row.name[locale] || dash).join(" · ")
              : dash
          }
        />
      </dl>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-2 px-3 py-2">
      <dt className="text-[0.68rem] text-petrol/70">{label}</dt>
      <dd className="mt-0.5 truncate text-[0.82rem] text-petrol tabular-nums">
        {value}
      </dd>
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
      className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed border-rule px-2.5 text-[0.78rem] font-medium text-petrol/70 transition-colors hover:border-brand-600/50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Plus className="size-3.5" />
      {label}
    </button>
  );
}
