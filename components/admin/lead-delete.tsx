"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { deleteLeads } from "@/lib/firebase/leads-admin";
import { Button, Callout, Th, Td } from "./ui";

/**
 * Choosing and removing rows from either tab of the pipeline. Test clicks and
 * test requests otherwise stay in the report for good (the user, 2026-10-19).
 * Only what is visible can be chosen, so a filter never deletes hidden rows,
 * and nothing goes without one confirmation naming the count.
 */
export function useLeadSelection(visibleIds: readonly string[]) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // A row that left the view (filter, or deleted elsewhere) is no longer chosen.
  const selected = useMemo(() => visibleIds.filter(id => chosen.has(id)), [visibleIds, chosen]);
  return {
    selected,
    has: (id: string) => chosen.has(id),
    toggle: (id: string) => setChosen(old => { const next = new Set(old); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
    all: selected.length > 0 && selected.length === visibleIds.length,
    toggleAll: () => setChosen(selected.length === visibleIds.length ? new Set() : new Set(visibleIds)),
    clear: () => setChosen(new Set()),
  };
}
export type LeadSelection = ReturnType<typeof useLeadSelection>;

export function SelectHead({ selection, label }: { selection: LeadSelection; label: string }) {
  return <Th className="w-9"><input type="checkbox" aria-label={label} checked={selection.all} onChange={selection.toggleAll} className="size-4 accent-brand-600"/></Th>;
}
export function SelectCell({ selection, id, label }: { selection: LeadSelection; id: string; label: string }) {
  return <Td className="w-9"><input type="checkbox" aria-label={label} checked={selection.has(id)} onChange={() => selection.toggle(id)} className="mt-0.5 size-4 accent-brand-600"/></Td>;
}
export function DeleteSelected({ selection }: { selection: LeadSelection }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const count = selection.selected.length;
  async function remove() {
    if (!count || busy || !confirm(`მონიშნული ${count} ჩანაწერი სამუდამოდ წაიშლება. წავშალოთ?`)) return;
    setBusy(true); setError("");
    // The live list drops the rows itself once Firestore has removed them.
    try { await deleteLeads(selection.selected); selection.clear(); }
    catch { setError("წაშლა ვერ მოხერხდა. განაახლეთ გვერდი და კვლავ სცადეთ."); }
    finally { setBusy(false); }
  }
  if (!count && !error) return null;
  return <div className="flex flex-wrap items-center gap-3">
    {count > 0 && <Button size="sm" variant="danger" icon={<Trash2 className="size-3.5"/>} busy={busy} disabled={busy} onClick={() => void remove()}>მონიშნულის წაშლა ({count})</Button>}
    {count > 0 && !busy && <Button size="sm" variant="ghost" onClick={selection.clear}>მონიშვნის მოხსნა</Button>}
    {error && <Callout tone="danger" icon={<AlertTriangle className="size-3.5"/>}>{error}</Callout>}
  </div>;
}
