"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string };

type SelectProps<T extends string> = {
  label: string;
  value: T;
  options: readonly SelectOption[];
  onChange: (value: T) => void;
  icon?: React.ReactNode;
  className?: string;
};

/**
 * Native <select> cannot be styled to match the dark surfaces, so this is a
 * light listbox with the keyboard behaviour that matters: Escape closes,
 * arrows move, Enter commits, outside click dismisses.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  className,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? options[0];

  // Only the outside-click subscription belongs in an effect. The highlighted
  // row is seeded in the open handler instead, so no render cascades here.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const openMenu = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value as T);
    setOpen(false);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(event) => {
          if (event.key === "Escape") return setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) return openMenu();
            setActive((i) =>
              event.key === "ArrowDown"
                ? (i + 1) % options.length
                : (i - 1 + options.length) % options.length,
            );
          }
          if (open && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            commit(active);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        className="w-full rounded-xl px-4 py-2.5 text-left transition-colors duration-300 hover:bg-white/[0.04]"
      >
        <span className="eyebrow block text-[0.625rem] text-white/45">{label}</span>
        <span className="mt-1.5 flex items-center gap-2.5">
          {icon && <span className="text-brand-400/80">{icon}</span>}
          <span className="flex-1 truncate text-[0.875rem] text-white/90">
            {selected.label}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-white/35 transition-transform duration-300",
              open && "rotate-180",
            )}
          />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-xl border border-white/10 bg-ink-850/95 p-1.5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li key={option.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => commit(index)}
                    onMouseEnter={() => setActive(index)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[0.85rem] transition-colors duration-200",
                      isSelected ? "text-brand-200" : "text-white/70",
                      active === index && "bg-white/[0.06]",
                    )}
                  >
                    {option.label}
                    {isSelected && <Check className="size-3.5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
