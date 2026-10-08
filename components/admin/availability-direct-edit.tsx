"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Search } from "lucide-react";
import {
  UNIT_STATUSES,
  UNIT_VIEWS,
  blocksOf,
  countsOf,
  floorsOf,
  replaceAvailabilityUnit,
  sameUnit,
  type AvailabilityUnit,
  type UnitStatus,
  type UnitView,
} from "@/lib/availability";
import { BoardConflictError, readBoardOnce, saveUnit, type StoredBoard } from "@/lib/firebase/availability-admin";
import { cn, formatAmount } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { availabilityDirectUi as ui } from "./copy";
import { refreshSite } from "./refresh-site";
import { Button, Callout } from "./ui";

/**
 * Routine changes belong on the board itself. A spreadsheet remains useful
 * for a new building or a bulk price list, but it makes a one-apartment sale
 * needlessly risky and turns the developer into the office's data clerk.
 */
type Draft = {
  block: string;
  floor: string;
  number: string;
  plan: string;
  area: string;
  price: string;
  status: UnitStatus;
  views: UnitView[];
};

const fieldClass = "h-9 w-full rounded-md border border-rule bg-surface px-3 text-[0.82rem] text-petrol focus-visible:outline-2 focus-visible:outline-brand-600";
const tileClass: Record<UnitStatus, string> = {
  available: "border-brand-600/45 bg-brand-600/10 text-brand-700",
  reserved: "border-petrol/30 bg-petrol/8 text-petrol",
  sold: "border-rule bg-petrol/5 text-petrol/70 line-through",
  unavailable: "border-dashed border-petrol/40 bg-surface text-petrol/80",
};

function draftOf(unit: AvailabilityUnit): Draft {
  return {
    block: unit.block,
    floor: String(unit.floor),
    number: unit.number,
    plan: unit.plan,
    area: String(unit.areaSqm),
    price: unit.priceUsd === null ? "" : String(unit.priceUsd),
    status: unit.status,
    views: [...unit.views],
  };
}

function candidateOf(draft: Draft): AvailabilityUnit | null {
  if (!/^-?\d+$/.test(draft.floor.trim()) || !/^\d+(?:\.\d{1,2})?$/.test(draft.area.trim())) return null;
  if (draft.price.trim() && !/^\d+$/.test(draft.price.trim())) return null;
  if (draft.price.trim() && Number(draft.price) === 0) return null;
  return {
    block: draft.block.trim(),
    floor: Number(draft.floor),
    number: draft.number.trim(),
    plan: draft.plan.trim(),
    areaSqm: Number(draft.area),
    priceUsd: draft.price.trim() ? Number(draft.price) : null,
    status: draft.status,
    views: draft.views,
  };
}

function identity(unit: AvailabilityUnit) {
  return `${unit.block.toLowerCase()}\u0000${unit.number.toLowerCase()}`;
}

function changesOf(before: AvailabilityUnit, after: AvailabilityUnit) {
  const shown = (unit: AvailabilityUnit) => ({
    [ui.block]: unit.block || ui.singleBlock,
    [ui.number]: unit.number,
    [ui.floor]: String(unit.floor),
    [ui.area]: String(unit.areaSqm),
    [ui.plan]: unit.plan || "-",
    [ui.price]: unit.priceUsd === null ? ui.priceRequest : `$${formatAmount(unit.priceUsd)}`,
    [ui.status]: ui.statuses[unit.status],
    [ui.views]: unit.views.map((view) => ui.viewLabels[view]).join(", ") || "-",
  });
  const oldValues = shown(before);
  const newValues = shown(after);
  return Object.entries(oldValues)
    .filter(([label, oldValue]) => oldValue !== newValues[label as keyof typeof newValues])
    .map(([label, oldValue]) => ({ label, before: oldValue, after: newValues[label as keyof typeof newValues] }));
}

export function AvailabilityDirectEdit({
  slug,
  board,
  onChanged,
}: {
  slug: string;
  board: StoredBoard;
  onChanged: (next: StoredBoard) => void;
}) {
  const { user } = useAuth();
  const [block, setBlock] = useState(blocksOf(board.units)[0] ?? "");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AvailabilityUnit | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const blocks = useMemo(() => blocksOf(board.units), [board.units]);
  const counts = useMemo(() => countsOf(board.units), [board.units]);
  const floors = useMemo(() => floorsOf(board.units.filter((unit) => unit.block === block)), [board.units, block]);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? board.units.filter((unit) => `${unit.block} ${unit.number}`.toLowerCase().includes(term)).slice(0, 40)
      : [];
  }, [board.units, query]);
  const candidate = draft ? candidateOf(draft) : null;
  const validation = selected && candidate ? replaceAvailabilityUnit(board.units, selected, candidate) : null;
  const changed = selected && candidate && !sameUnit(selected, candidate);
  /*
   * A price that moves by more than 30% is far likelier a typo than a
   * repricing - one zero too many or too few is a factor of ten. It needs an
   * explicit "yes, this price is right", tied to the exact figure, so
   * editing the price again asks again.
   */
  const priceJump = Boolean(
    selected?.priceUsd && candidate?.priceUsd &&
    Math.abs(candidate.priceUsd - selected.priceUsd) / selected.priceUsd > 0.3,
  );
  const [confirmedPrice, setConfirmedPrice] = useState<number | null>(null);
  const priceOk = !priceJump || confirmedPrice === candidate?.priceUsd;
  const valid = Boolean(validation && !validation.error && changed && priceOk);
  const changes = selected && candidate ? changesOf(selected, candidate) : [];

  function choose(unit: AvailabilityUnit) {
    setSelected(unit);
    setDraft(draftOf(unit));
    setMessage(null);
  }

  function edit(patch: Partial<Draft>) {
    setDraft((current) => current ? { ...current, ...patch } : current);
    setMessage(null);
  }

  async function save() {
    if (!selected || !candidate || !valid || !user) return;
    setBusy(true);
    setMessage(null);
    try {
      const latest = await saveUnit(slug, selected, candidate, user.uid);
      onChanged(latest);
      const updated = latest.units.find((unit) => identity(unit) === identity(candidate)) ?? null;
      setBlock(candidate.block);
      setSelected(updated);
      setDraft(updated ? draftOf(updated) : null);
      const refreshed = await refreshSite(user);
      setMessage({ tone: "success", text: refreshed === "refreshed" ? ui.saved : ui.savedDelayed });
    } catch (error) {
      if (error instanceof BoardConflictError) {
        const latest = await readBoardOnce(slug).catch(() => null);
        if (latest) onChanged(latest);
        setSelected(null);
        setDraft(null);
        setMessage({ tone: "danger", text: ui.conflict });
      } else {
        setMessage({ tone: "danger", text: ui.failed });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-rule bg-surface-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[0.88rem] font-semibold text-petrol">{ui.title}</h3>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-petrol/80">{ui.hint}</p>
        </div>
        <p className="text-[0.74rem] text-petrol/80">{ui.counts(counts.available, counts.reserved, counts.sold, counts.unavailable)}</p>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            {blocks.length > 1 && (
              <label className="min-w-36 flex-1 text-[0.75rem] text-petrol/80">
                {ui.block}
                <select className={cn(fieldClass, "mt-1")} value={block} onChange={(event) => setBlock(event.target.value)}>
                  {blocks.map((entry) => <option key={entry} value={entry}>{entry || ui.singleBlock}</option>)}
                </select>
              </label>
            )}
            <label className="min-w-44 flex-1 text-[0.75rem] text-petrol/80">
              {ui.search}
              <span className="relative mt-1 block">
                <Search className="absolute top-2.5 left-2.5 size-4 text-petrol/70" aria-hidden />
                <input className={cn(fieldClass, "pl-8")} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ui.searchPlaceholder} />
              </span>
            </label>
          </div>
          <div className="mt-3 max-h-[29rem] overflow-auto rounded-md border border-rule bg-surface p-2">
            {query.trim() ? (
              matches.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {matches.map((unit) => (
                    <button key={identity(unit)} type="button" onClick={() => choose(unit)}
                      className={cn("min-h-10 rounded border px-2 text-left text-[0.8rem]", tileClass[unit.status], selected && identity(selected) === identity(unit) && "outline-2 outline-brand-600")}>
                      {unit.block && `${unit.block} · `}{unit.number}
                    </button>
                  ))}
                </div>
              ) : <p className="p-2 text-[0.8rem] text-petrol/80">{ui.noMatch}</p>
            ) : (
              <div className="space-y-2">
                {floors.map((floor) => (
                  <div key={floor.floor} className="flex items-start gap-2">
                    <span className="w-8 shrink-0 pt-2 text-right text-[0.73rem] font-medium text-petrol/75">{floor.floor}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {floor.units.map((unit) => (
                        <button key={identity(unit)} type="button" onClick={() => choose(unit)}
                          aria-label={ui.apartment(unit.block, unit.number, ui.statuses[unit.status])}
                          className={cn("min-h-9 min-w-11 rounded border px-1.5 text-[0.75rem] font-medium", tileClass[unit.status], selected && identity(selected) === identity(unit) && "outline-2 outline-brand-600")}>
                          {unit.number}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="mt-2 text-[0.72rem] text-petrol/75">{ui.legend}</p>
        </div>

        <div className="min-w-0 rounded-md border border-rule bg-surface p-4">
          {!selected || !draft ? (
            <p className="text-[0.82rem] text-petrol/80">{ui.choose}</p>
          ) : (
            <div className="space-y-3">
              <h4 className="text-[0.88rem] font-semibold text-petrol">{ui.edit} {selected.block} {selected.number}</h4>
              <div className="grid grid-cols-2 gap-2">
                <Field label={ui.block}><input className={fieldClass} value={draft.block} onChange={(event) => edit({ block: event.target.value })} disabled={busy} maxLength={20} /></Field>
                <Field label={ui.number}><input className={fieldClass} value={draft.number} onChange={(event) => edit({ number: event.target.value })} disabled={busy} maxLength={20} /></Field>
                <Field label={ui.floor}><input className={fieldClass} inputMode="numeric" value={draft.floor} onChange={(event) => edit({ floor: event.target.value })} disabled={busy} /></Field>
                <Field label={ui.area}><input className={fieldClass} inputMode="decimal" value={draft.area} onChange={(event) => edit({ area: event.target.value })} disabled={busy} /></Field>
              </div>
              <Field label={ui.plan}><input className={fieldClass} value={draft.plan} onChange={(event) => edit({ plan: event.target.value })} disabled={busy} maxLength={60} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label={ui.price}><input className={fieldClass} inputMode="numeric" value={draft.price} onChange={(event) => edit({ price: event.target.value })} disabled={busy} placeholder={ui.priceRequest} /></Field>
                <Field label={ui.status}>
                  <select className={fieldClass} value={draft.status} onChange={(event) => edit({ status: event.target.value as UnitStatus })} disabled={busy}>
                    {UNIT_STATUSES.map((status) => <option key={status} value={status}>{ui.statuses[status]}</option>)}
                  </select>
                </Field>
              </div>
              <fieldset disabled={busy}>
                <legend className="text-[0.75rem] text-petrol/80">{ui.views}</legend>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {UNIT_VIEWS.map((view) => (
                    <label key={view} className="flex items-center gap-1.5 text-[0.75rem] text-petrol">
                      <input type="checkbox" checked={draft.views.includes(view)} onChange={(event) => edit({ views: event.target.checked ? [...draft.views, view] : draft.views.filter((entry) => entry !== view) })} />
                      {ui.viewLabels[view]}
                    </label>
                  ))}
                </div>
              </fieldset>
              {changes.length > 0 && (
                <div className="rounded-md bg-petrol/5 p-2 text-[0.75rem] text-petrol/85">
                  <p className="font-medium">{ui.reviewTitle}</p>
                  <ul className="mt-1 space-y-1">
                    {changes.map((change) => <li key={change.label}>{change.label}: {change.before} → {change.after}</li>)}
                  </ul>
                </div>
              )}
              {priceJump && candidate?.priceUsd && selected?.priceUsd && (
                <label className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger/5 p-2 text-[0.75rem] text-petrol/90">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={confirmedPrice === candidate.priceUsd}
                    onChange={(event) => setConfirmedPrice(event.target.checked ? candidate.priceUsd : null)}
                  />
                  <span>{ui.priceJump(selected.priceUsd, candidate.priceUsd)}</span>
                </label>
              )}
              {draft && !candidate && <p className="text-[0.75rem] text-danger">{ui.invalid}</p>}
              {validation?.error && <p className="text-[0.75rem] text-danger">{validation.error === "duplicate" ? ui.duplicate : ui.invalid}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" icon={<Check className="size-3.5" />} busy={busy} disabled={!valid || busy} onClick={() => void save()}>{ui.save}</Button>
                <Button variant="ghost" disabled={busy} onClick={() => { setDraft(draftOf(selected)); setMessage(null); }}>{ui.reset}</Button>
              </div>
            </div>
          )}
          {message && <Callout tone={message.tone} icon={message.tone === "danger" ? <AlertTriangle className="size-3.5" /> : <Check className="size-3.5" />}>{message.text}</Callout>}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-[0.75rem] text-petrol/80">{label}<span className="mt-1 block">{children}</span></label>;
}
