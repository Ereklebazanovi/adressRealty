"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Native modal focus/escape semantics also serve the phone drawers. Keeping
 * destructive and spending confirmations here makes both explicit actions,
 * while the ordinary chat never interrupts the office with setup forms. */
export function AssistantDialog({ open, title, onClose, children, sheet = false, large = false }: {
  open: boolean; title: string; onClose(): void; children: ReactNode; sheet?: boolean; large?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null), titleId = useId();
  useEffect(() => { const node = dialog.current; if (open && !node?.open) node?.showModal(); else if (!open && node?.open) node.close(); }, [open]);
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose(); }}
    className={sheet ? "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-rule bg-surface text-petrol backdrop:bg-scrim/40" : `m-auto w-[calc(100%-2rem)] ${large ? "max-w-5xl" : "max-w-md"} rounded-2xl border border-rule bg-surface p-4 text-petrol shadow-xl backdrop:bg-scrim/40`}>
    <header className={`flex items-center justify-between gap-4 ${sheet ? "border-b border-rule p-4" : "mb-4"}`}><h2 id={titleId} className="font-semibold">{title}</h2><button type="button" aria-label="დახურვა" onClick={onClose} className="rounded-lg p-2 text-petrol/70 hover:bg-surface-2"><X className="size-4"/></button></header>
    {children}
  </dialog>;
}
