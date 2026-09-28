"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import {
  deleteTourPackage,
  newTourPackageId,
  saveTourPackage,
  swapTourPackageOrder,
  watchTourPackages,
} from "@/lib/firebase/tour-packages-admin";
import { localeMeta, sourceLocale, type Locale, type Localized } from "@/lib/i18n";
import {
  TOUR_PACKAGE_LIMITS,
  blankLocalized,
  type TourPackage,
} from "@/lib/tour-packages";
import { formatAmount } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { LocaleSwitch } from "./controls";
import { Field, FieldLabel } from "./field";
import { refreshSite } from "./refresh-site";
import { TranslateButton } from "./translate-button";
import { Badge, Button, Callout, EmptyState, ROW, Table, TableFrame, Td, Th } from "./ui";
import { tourUi } from "./copy";

/**
 * /admin/tour - the tour packages. A list with the order the site shows them
 * in, and one editor above it for the package being written, new or old.
 *
 * Numbers are held as strings while typed, so a broker clearing the price
 * field to retype it is not fighting a field that snaps back to 0. They
 * become numbers only on save, where an empty price is "on request".
 */

type Draft = {
  id: string;
  isNew: boolean;
  name: Localized;
  summary: Localized;
  includes: Localized[];
  days: string;
  price: string;
  order: number;
  active: boolean;
};

function draftOf(entry: TourPackage): Draft {
  return {
    id: entry.id,
    isNew: false,
    name: { ...entry.name },
    summary: { ...entry.summary },
    includes: entry.includes.map((item) => ({ ...item })),
    days: String(entry.days),
    price: entry.priceUsd ? String(entry.priceUsd) : "",
    order: entry.order,
    active: entry.active,
  };
}

function freshDraft(order: number): Draft {
  return {
    id: newTourPackageId(),
    isNew: true,
    name: blankLocalized(),
    summary: blankLocalized(),
    includes: [blankLocalized()],
    days: "3",
    price: "",
    order,
    // Active by default: a broker saves a package when it is ready to sell.
    active: true,
  };
}

/** The draft as a package, or `null` when it is not yet a valid one. */
function packageOf(draft: Draft): TourPackage | null {
  const days = Number(draft.days);
  const price = draft.price.trim() === "" ? null : Number(draft.price.replace(/[\s,]/g, ""));
  if (!draft.name[sourceLocale].trim()) return null;
  if (!Number.isInteger(days) || days < 1 || days > TOUR_PACKAGE_LIMITS.maxDays) return null;
  if (price !== null && (!Number.isFinite(price) || price <= 0 || price >= TOUR_PACKAGE_LIMITS.maxPriceUsd)) {
    return null;
  }
  return {
    id: draft.id,
    name: draft.name,
    summary: draft.summary,
    includes: draft.includes.filter((item) => item[sourceLocale].trim()),
    days,
    priceUsd: price === null ? null : Math.round(price),
    order: draft.order,
    active: draft.active,
  };
}

export function TourPackagesAdmin() {
  const { user } = useAuth();
  const [rows, setRows] = useState<TourPackage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [locale, setLocale] = useState<Locale>(sourceLocale);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string }
  >({ kind: "idle" });

  useEffect(
    () =>
      watchTourPackages(
        (next) => {
          setRows(next);
          setError(null);
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  const targets = useMemo(() => {
    if (!draft) return [];
    return [
      { id: "name", value: draft.name },
      { id: "summary", value: draft.summary },
      ...draft.includes.map((item, index) => ({ id: `includes.${index}`, value: item })),
    ];
  }, [draft]);

  function applyTranslation(filled: { id: string; locale: Locale; text: string }[]) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: Draft = structuredClone(prev);
      for (const { id, locale: code, text } of filled) {
        if (id === "name") next.name[code] = text;
        else if (id === "summary") next.summary[code] = text;
        else {
          const item = next.includes[Number(id.split(".")[1])];
          if (item) item[code] = text;
        }
      }
      return next;
    });
  }

  async function onSave() {
    if (!draft || !user) return;
    const entry = packageOf(draft);
    if (!entry) {
      setStatus({ kind: "error", text: tourUi.invalid });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await saveTourPackage(entry, user.uid);
      const refreshed = await refreshSite(user);
      setDraft(null);
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? tourUi.saved : tourUi.savedDelayed });
    } catch {
      setStatus({ kind: "error", text: tourUi.failed });
    }
  }

  async function onMove(index: number, delta: -1 | 1) {
    if (!rows || !user) return;
    const a = rows[index];
    const b = rows[index + delta];
    if (!a || !b) return;
    // Two packages with the same order would never swap, so ties are pulled
    // apart first.
    const ordered = a.order === b.order ? { ...b, order: b.order + delta } : b;
    await swapTourPackageOrder(a, ordered, user.uid);
    await refreshSite(user);
  }

  async function onDelete(entry: TourPackage) {
    if (!user || !confirm(tourUi.removeConfirm)) return;
    await deleteTourPackage(entry.id);
    await refreshSite(user);
  }

  const nextOrder = (rows ?? []).reduce((max, entry) => Math.max(max, entry.order), 0) + 10;

  return (
    <div className="flex flex-col gap-4">
      {!draft && (
        <div>
          <Button
            variant="primary"
            icon={<Plus className="size-3.5" />}
            onClick={() => {
              setDraft(freshDraft(nextOrder));
              setStatus({ kind: "idle" });
            }}
          >
            {tourUi.add}
          </Button>
        </div>
      )}

      {status.kind === "ok" && (
        <Callout tone="success" icon={<Check className="size-3.5" />}>
          {status.text}
        </Callout>
      )}
      {status.kind === "error" && !draft && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {status.text}
        </Callout>
      )}

      {draft && (
        <section className="flex flex-col gap-4 rounded-lg border border-rule bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <LocaleSwitch active={locale} onChange={setLocale} />
            <TranslateButton targets={targets} source={locale} onApply={applyTranslation} />
          </div>

          <Field
            label={`${tourUi.fieldName} · ${localeMeta[locale].label}`}
            required={locale === sourceLocale}
            value={draft.name[locale]}
            onChange={(value) => setDraft({ ...draft, name: { ...draft.name, [locale]: value } })}
          />
          <Field
            label={`${tourUi.fieldSummary} · ${localeMeta[locale].label}`}
            value={draft.summary[locale]}
            onChange={(value) => setDraft({ ...draft, summary: { ...draft.summary, [locale]: value } })}
          />

          <div>
            <FieldLabel>{`${tourUi.fieldIncludes} · ${localeMeta[locale].label}`}</FieldLabel>
            <ul className="mt-1.5 flex flex-col gap-2">
              {draft.includes.map((item, index) => (
                <li key={index} className="flex items-end gap-2">
                  <Field
                    className="flex-1"
                    label={`${tourUi.fieldInclude} ${index + 1}`}
                    value={item[locale]}
                    onChange={(value) =>
                      setDraft({
                        ...draft,
                        includes: draft.includes.map((entry, at) =>
                          at === index ? { ...entry, [locale]: value } : entry,
                        ),
                      })
                    }
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<X className="size-3.5" />}
                    title={tourUi.remove}
                    onClick={() =>
                      setDraft({ ...draft, includes: draft.includes.filter((_, at) => at !== index) })
                    }
                  />
                </li>
              ))}
            </ul>
            {draft.includes.length < TOUR_PACKAGE_LIMITS.maxIncludes && (
              <Button
                size="sm"
                className="mt-2"
                icon={<Plus className="size-3.5" />}
                onClick={() => setDraft({ ...draft, includes: [...draft.includes, blankLocalized()] })}
              >
                {tourUi.addInclude}
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label={tourUi.fieldDays}
              required
              inputMode="numeric"
              value={draft.days}
              onChange={(value) => setDraft({ ...draft, days: value.replace(/\D/g, "") })}
            />
            <Field
              label={tourUi.fieldPrice}
              hint={tourUi.fieldPriceHint}
              inputMode="numeric"
              value={draft.price}
              onChange={(value) => setDraft({ ...draft, price: value.replace(/[^\d\s,]/g, "") })}
            />
            <label className="flex items-center gap-2 self-center pt-4 text-[0.83rem] text-petrol">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
                className="size-4 accent-brand-600"
              />
              {tourUi.fieldActive}
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Save className="size-3.5" />}
              busy={status.kind === "busy"}
              onClick={() => void onSave()}
            >
              {tourUi.save}
            </Button>
            <Button onClick={() => setDraft(null)}>{tourUi.cancel}</Button>
          </div>
          {status.kind === "error" && (
            <div role="alert">
              <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
                {status.text}
              </Callout>
            </div>
          )}
        </section>
      )}

      {error ? (
        <EmptyState text={error} />
      ) : rows === null ? null : rows.length === 0 ? (
        <EmptyState text={tourUi.empty} />
      ) : (
        <TableFrame>
          <Table minWidth="36rem">
            <thead>
              <tr>
                <Th>{tourUi.fieldName}</Th>
                <Th className="w-24">{tourUi.fieldDays}</Th>
                <Th className="w-32">{tourUi.fieldPrice}</Th>
                <Th className="w-56 text-right">{""}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry, index) => (
                <tr key={entry.id} className={ROW}>
                  <Td>
                    <p className="font-medium text-petrol">{entry.name.ka}</p>
                    <div className="mt-1">
                      <Badge tone={entry.active ? "positive" : "neutral"}>
                        {entry.active ? tourUi.active : tourUi.hidden}
                      </Badge>
                    </div>
                  </Td>
                  <Td className="tabular-nums">{tourUi.days(entry.days)}</Td>
                  <Td className="tabular-nums">
                    {entry.priceUsd ? `$${formatAmount(entry.priceUsd)}` : tourUi.onRequest}
                  </Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<ArrowUp className="size-3.5" />} title={tourUi.moveUp} disabled={index === 0} onClick={() => void onMove(index, -1)} />
                      <Button size="sm" variant="ghost" icon={<ArrowDown className="size-3.5" />} title={tourUi.moveDown} disabled={index === rows.length - 1} onClick={() => void onMove(index, 1)} />
                      <Button
                        size="sm"
                        icon={<Pencil className="size-3.5" />}
                        onClick={() => {
                          setDraft(draftOf(entry));
                          setStatus({ kind: "idle" });
                        }}
                      >
                        {tourUi.edit}
                      </Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} title={tourUi.remove} onClick={() => void onDelete(entry)} />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}
