"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  DEFAULT_SETTINGS,
  gelFromUsd,
  mailtoHref,
  telAltHref,
  telHref,
  whatsappHref,
  type SiteSettings,
} from "@/lib/settings";

/**
 * The live site settings, read on the server and handed down.
 *
 * Same arrangement as the locale: the server is the source of truth and this
 * provider only exposes it plus the derivations, so no component fetches
 * anything and the values are in the prerendered HTML rather than arriving
 * after paint. A phone number that appears a moment late is worse than one
 * that is an hour stale.
 */
type SettingsContextValue = {
  settings: SiteSettings;
  /** `tel:` for the office line. */
  tel: string;
  /** `tel:` for the second sales line, or null when there is not one. */
  telAlt: string | null;
  /** `mailto:` for the office address. */
  mailto: string;
  /** wa.me, optionally carrying a prefilled message. */
  wa: (message?: string) => string;
  /** The "≈ ₾…" figure beside a dollar price, at the current rate. */
  gel: (usd: number) => number;
};

/**
 * Defaults rather than null.
 *
 * A component rendered outside the provider should show the client's real
 * phone number, not throw — this context carries contact details, and the
 * failure mode of a hard error is a blank page where a working call button
 * belongs. `useLocale` throws because a missing locale is a bug with no
 * sensible fallback; a missing settings provider has one.
 */
const SettingsContext = createContext<SettingsContextValue | null>(null);

function derive(settings: SiteSettings): SettingsContextValue {
  return {
    settings,
    tel: telHref(settings),
    telAlt: telAltHref(settings),
    mailto: mailtoHref(settings),
    wa: (message?: string) => whatsappHref(settings, message),
    gel: (usd: number) => gelFromUsd(usd, settings.usdToGel),
  };
}

const FALLBACK = derive(DEFAULT_SETTINGS);

export function SettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: ReactNode;
}) {
  const value = useMemo(() => derive(settings), [settings]);

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext) ?? FALLBACK;
}
