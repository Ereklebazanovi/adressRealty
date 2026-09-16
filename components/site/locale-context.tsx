"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { pick, type Locale, type Localized } from "@/lib/i18n";

/*
 * The URL is the single source of truth for the active language. The server
 * reads it from the [locale] route segment and hands it down, so this provider
 * only has to expose it plus the field resolver.
 */
type LocaleContextValue = {
  locale: Locale;
  /** Resolve one localized field against the active language. */
  t: <T>(field: Localized<T>) => T;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const value = useMemo<LocaleContextValue>(
    () => ({ locale, t: <T,>(field: Localized<T>) => pick(field, locale) }),
    [locale],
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
