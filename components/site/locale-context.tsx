"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  defaultLocale,
  isLocale,
  localeMeta,
  pick,
  type Locale,
  type Localized,
} from "@/lib/i18n";

const STORAGE_KEY = "address-realty:locale";

/*
 * The chosen language lives in a tiny external store rather than useState.
 * The server always renders the default locale, so reading localStorage with
 * useSyncExternalStore lets React reconcile the difference after hydration
 * without a mismatch warning and without a setState inside an effect.
 */
let current: Locale = defaultLocale;
let hydrated = false;
const listeners = new Set<() => void>();

function readStored(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored && isLocale(stored) ? stored : defaultLocale;
  } catch {
    // Private mode or blocked storage — fall back to the default.
    return defaultLocale;
  }
}

const localeStore = {
  subscribe(onChange: () => void) {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  },
  getSnapshot(): Locale {
    if (!hydrated) {
      current = readStored();
      hydrated = true;
    }
    return current;
  },
  getServerSnapshot(): Locale {
    return defaultLocale;
  },
  set(next: Locale) {
    if (next === current && hydrated) return;
    current = next;
    hydrated = true;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persisting is a convenience; ignore storage failures.
    }
    for (const listener of listeners) listener();
  },
};

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Resolve one localized field against the active language. */
  t: <T>(field: Localized<T>) => T;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    localeStore.subscribe,
    localeStore.getSnapshot,
    localeStore.getServerSnapshot,
  );

  // Keep the document language in step so screen readers, hyphenation and
  // translation tooling all see the language actually on screen.
  useEffect(() => {
    document.documentElement.lang = localeMeta[locale].htmlLang;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => localeStore.set(next), []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: <T,>(field: Localized<T>) => pick(field, locale),
    }),
    [locale, setLocale],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <LocaleProvider>");
  return ctx;
}
