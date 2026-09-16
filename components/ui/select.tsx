"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string };

type SelectProps<T extends string> = {
  label: string;
  value: T;
  options: readonly SelectOption[];
  onChange: (value: T) => void;
  icon?: React.ReactNode;
  className?: string;
  /** Rendered on the hero video plate, which is dark in both themes. */
  onDark?: boolean;
};

type Anchor = {
  left: number;
  width: number;
  top: number;
  maxHeight: number;
  up: boolean;
};

/** Roughly one row, used only to guess whether the list fits below. */
const ROW = 42;
const GAP = 8;

/**
 * Native <select> cannot be styled to match these surfaces, so this is a
 * light listbox with the keyboard behaviour that matters: Escape closes,
 * arrows move, Enter commits, outside click dismisses.
 *
 * The panel goes through a portal into <body> rather than being positioned
 * inside the trigger. An absolutely-positioned panel is clipped by any
 * ancestor with `overflow: hidden` — and the hero has to clip, because the
 * video plate scales inside it — and it is also trapped in that section's
 * stacking context, so it paints underneath whatever section follows. A
 * portal has neither problem, and it is the only fix that keeps working as
 * sections are added or reordered.
 *
 * `onDark` exists because one instance sits on the hero video rather than on
 * the page ground. That plate does not follow the theme, so those colours are
 * literals rather than role tokens.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  className,
  onDark = false,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();
  const hydrated = useHydrated();

  const selected = options.find((o) => o.value === value) ?? options[0];

  /**
   * Measures the trigger and decides which way the panel opens. Flipping up
   * matters most for the field sitting lowest on the hero, where there is
   * often no room below at all.
   */
  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;

    const r = el.getBoundingClientRect();
    const wanted = Math.min(options.length * ROW + 12, 320);
    const below = window.innerHeight - r.bottom - GAP * 2;
    const above = r.top - GAP * 2;
    const up = below < wanted && above > below;

    setAnchor({
      left: r.left,
      width: r.width,
      top: up ? r.top - GAP : r.bottom + GAP,
      maxHeight: Math.max(140, Math.min(wanted, up ? above : below)),
      up,
    });
  }, [options.length]);

  // Only the subscriptions belong in an effect; the first measurement is
  // taken in the open handler, where the layout has already settled.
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
    // Capture phase, so the panel also tracks scrolling containers.
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, measure]);

  const openMenu = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    measure();
    setOpen(true);
  };

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value as T);
    setOpen(false);
    triggerRef.current?.focus();
  };

  /** Moves the highlight and keeps it inside the scroll box, synchronously. */
  const move = (delta: number) => {
    const next = (active + delta + options.length) % options.length;
    setActive(next);
    listRef.current
      ?.querySelector(`[data-index="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const panel = anchor ? (
    <motion.ul
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label={label}
      initial={{ opacity: 0, y: anchor.up ? 6 : -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: anchor.up ? 6 : -6, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: "fixed",
        left: anchor.left,
        width: anchor.width,
        top: anchor.top,
        maxHeight: anchor.maxHeight,
        translate: anchor.up ? "0 -100%" : undefined,
      }}
      className={cn(
        "z-80 overflow-y-auto overscroll-contain rounded-xl border p-1.5 backdrop-blur-xl",
        onDark
          ? "border-white/15 bg-plate/95 shadow-[0_22px_48px_-20px_rgba(0,0,0,0.75)]"
          : "border-rule bg-surface/97 shadow-[0_22px_48px_-20px_rgba(40,28,18,0.26)]",
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        return (
          <li key={option.value} role="option" aria-selected={isSelected}>
            <button
              type="button"
              data-index={index}
              onClick={() => commit(index)}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[0.85rem] transition-colors duration-200",
                onDark
                  ? isSelected
                    ? "text-brand-200"
                    : "text-white/80"
                  : isSelected
                    ? "text-brand-600"
                    : "text-petrol/80",
                active === index &&
                  (onDark ? "bg-white/10" : "bg-petrol/[0.05]"),
              )}
            >
              {option.label}
              {isSelected && <Check className="size-3.5 shrink-0" />}
            </button>
          </li>
        );
      })}
    </motion.ul>
  ) : null;

  return (
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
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
        className={cn(
          "w-full rounded-xl px-4 py-2.5 text-left transition-colors duration-300",
          onDark ? "hover:bg-white/10" : "hover:bg-petrol/[0.04]",
        )}
      >
        <span
          className={cn(
            "eyebrow block text-[0.625rem]",
            onDark ? "text-white/65" : "text-petrol/70",
          )}
        >
          {label}
        </span>
        <span className="mt-1.5 flex items-center gap-2.5">
          {icon && (
            <span className={onDark ? "text-brand-200" : "text-brand-600"}>
              {icon}
            </span>
          )}
          <span
            className={cn(
              "flex-1 truncate text-[0.875rem]",
              onDark ? "text-white" : "text-petrol",
            )}
          >
            {selected.label}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 transition-transform duration-300",
              onDark ? "text-white/60" : "text-petrol/70",
              open && "rotate-180",
            )}
          />
        </span>
      </button>

      {hydrated &&
        createPortal(
          <AnimatePresence>{open && panel}</AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
