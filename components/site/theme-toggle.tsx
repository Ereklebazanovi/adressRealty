"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/* Never fires — the store has no changes to report. It exists so the hook
   can return a different value on the server than on the client. */
const noopSubscribe = () => () => {};

/**
 * False while rendering on the server and through the first client render,
 * true afterwards. useSyncExternalStore is the hydration-safe way to ask
 * this; the older `useState` + `useEffect` mount flag sets state inside an
 * effect, which React 19 flags.
 */
function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * The resolved theme is only knowable on the client, so the button holds its
 * size but shows no icon until hydration. Rendering a guess instead would
 * flash the wrong icon on every load.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();

  const isDark = resolvedTheme === "dark";
  const label = t(isDark ? dict.header.lightMode : dict.header.darkMode);

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      disabled={!hydrated}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-rule text-petrol/70 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol",
        className,
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {hydrated && (
          <motion.span
            key={isDark ? "moon" : "sun"}
            initial={{ opacity: 0, rotate: -70, scale: 0.7 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 70, scale: 0.7 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex items-center justify-center"
          >
            {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
