"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { useHydrated } from "@/lib/use-hydrated";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads";
import { cn } from "@/lib/utils";
import { DOTS, TONES } from "./ui";
import { STATUS_META, ui } from "./copy";

/**
 * The status chip in a table row, which is also the control that changes it.
 *
 * Deliberately not `components/ui/select.tsx`. That one is a filter field —
 * it stacks an eyebrow label above the value, which is three times the height
 * a table cell can give it, and its options are plain text. Here the current
 * value has to *be* the coloured chip, and each option has to carry its own
 * colour, which is the whole point of the column. Same portal reasoning
 * though: a menu positioned inside the row would be clipped by the table's
 * own `overflow-x-auto`.
 */

/** Matches the option row below; the menu is measured from it. */
const OPTION_HEIGHT = 30;

export function StatusSelect({
  value,
  onChange,
  busy = false,
}: {
  value: LeadStatus;
  onChange: (status: LeadStatus) => void;
  /** A write is in flight; the chip dims rather than moving twice. */
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(
    null,
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();
  const hydrated = useHydrated();

  const meta = STATUS_META[value];

  /** Five fixed rows, so the only question is whether they fit below. */
  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const wanted = LEAD_STATUSES.length * OPTION_HEIGHT + 10;
    const up = window.innerHeight - r.bottom < wanted && r.top > wanted;
    setAnchor({
      left: Math.min(r.left, window.innerWidth - 200),
      top: up ? r.top - 6 - wanted : r.bottom + 6,
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const reposition = () => measure();

    document.addEventListener("mousedown", onPointerDown);
    // Capture phase, so the menu tracks the table's own horizontal scroll.
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, measure]);

  const openMenu = () => {
    setActive(Math.max(0, LEAD_STATUSES.indexOf(value)));
    measure();
    setOpen(true);
  };

  const commit = (index: number) => {
    const next = LEAD_STATUSES[index];
    setOpen(false);
    triggerRef.current?.focus();
    // No write when nothing changed — a re-selected status should not stamp a
    // new `statusChangedAt` and should not cost a round trip.
    if (next && next !== value) onChange(next);
  };

  const move = (delta: number) =>
    setActive((active + delta + LEAD_STATUSES.length) % LEAD_STATUSES.length);

  const panel = anchor ? (
    <motion.ul
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label={ui.statusLabel}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: "fixed", left: anchor.left, top: anchor.top }}
      className="z-80 w-48 rounded-md border border-rule bg-surface p-1 shadow-[0_12px_28px_-14px_rgba(12,20,28,0.45)]"
    >
      {LEAD_STATUSES.map((status, index) => {
        const option = STATUS_META[status];
        const isSelected = status === value;
        return (
          <li key={status} role="option" aria-selected={isSelected}>
            <button
              type="button"
              onClick={() => commit(index)}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex h-7.5 w-full items-center gap-2 rounded px-2 text-left text-[0.78rem] text-petrol/85 transition-colors",
                active === index && "bg-petrol/6",
              )}
            >
              <span
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  DOTS[option.tone],
                )}
              />
              <span className="flex-1 truncate">{option.label}</span>
              {isSelected && (
                <Check className="size-3.5 shrink-0 text-brand-600" />
              )}
            </button>
          </li>
        );
      })}
    </motion.ul>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(event) => {
          if (event.key === "Escape") return setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) return openMenu();
            move(event.key === "ArrowDown" ? 1 : -1);
          }
          if (open && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            commit(active);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={`${ui.colStatus}: ${meta.label}`}
        title={ui.statusLabel}
        className={cn(
          "inline-flex h-7 w-full items-center gap-1.5 rounded-md border px-2 text-[0.75rem] font-medium whitespace-nowrap transition-opacity",
          TONES[meta.tone],
          busy && "opacity-45",
        )}
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", DOTS[meta.tone])} />
        <span className="flex-1 text-left">{meta.label}</span>
        <ChevronDown
          className={cn(
            "size-3 shrink-0 opacity-60 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {hydrated &&
        createPortal(
          <AnimatePresence>{open && panel}</AnimatePresence>,
          document.body,
        )}
    </>
  );
}
