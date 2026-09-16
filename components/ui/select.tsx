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
  /** Rendered on the hero video plate, which is dark in both themes. */
  onDark?: boolean;
};

/**
 * Native <select> cannot be styled to match these surfaces, so this is a
 * light listbox with the keyboard behaviour that matters: Escape closes,
 * arrows move, Enter commits, outside click dismisses.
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
            className={cn(
              "absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-xl border p-1.5 backdrop-blur-xl",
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
        )}
      </AnimatePresence>
    </div>
  );
}
