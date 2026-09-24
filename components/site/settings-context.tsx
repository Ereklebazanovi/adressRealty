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
import {
  CURRENCY_SYMBOL,
  estimateFromUsd,
  type EstimateCurrency,
  type FxRates,
} from "@/lib/fx";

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
  /**
   * The "≈ ₾…" figure beside a dollar price: at the National Bank's rate when
   * it answered, at the panel's rate when it did not.
   */
  gel: (usd: number) => number;
  /**
   * The same estimate in another currency, with its symbol. Falls back to
   * the lari when NBG did not supply that rate, so a caller never has to
   * handle a missing figure.
   */
  estimate: (
    usd: number,
    currency: EstimateCurrency,
  ) => { symbol: string; amount: number };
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

function derive(
  settings: SiteSettings,
  fx: FxRates | null,
): SettingsContextValue {
  const usdToGel = fx?.gelPer.USD ?? settings.usdToGel;
  const gel = (usd: number) => gelFromUsd(usd, usdToGel);

  return {
    settings,
    tel: telHref(settings),
    telAlt: telAltHref(settings),
    mailto: mailtoHref(settings),
    wa: (message?: string) => whatsappHref(settings, message),
    gel,
    estimate: (usd, currency) => {
      const amount =
        currency === "GEL" || !fx ? null : estimateFromUsd(usd, currency, fx);
      return amount === null
        ? { symbol: CURRENCY_SYMBOL.GEL, amount: gel(usd) }
        : { symbol: CURRENCY_SYMBOL[currency], amount };
    },
  };
}

const FALLBACK = derive(DEFAULT_SETTINGS, null);

export function SettingsProvider({
  settings,
  fx = null,
  children,
}: {
  settings: SiteSettings;
  /** Today's NBG rates, or null to use the panel's rate. See `lib/fx.ts`. */
  fx?: FxRates | null;
  children: ReactNode;
}) {
  const value = useMemo(() => derive(settings, fx), [settings, fx]);

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext) ?? FALLBACK;
}
