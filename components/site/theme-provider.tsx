"use client";

import type { ReactNode } from "react";
import { ThemeProvider as NextThemeProvider } from "next-themes";

/**
 * Light is the brand's base — the ivory is the logo's own disc colour — so
 * the OS preference is deliberately not followed. A visitor on a dark desktop
 * still lands on the identity the client signed off, and the header toggle is
 * the only thing that changes it.
 *
 * disableTransitionOnChange stays off on purpose: the 500ms colour cross-fade
 * in globals.css is the point of the switch.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange={false}
      storageKey="address-realty-theme"
    >
      {children}
    </NextThemeProvider>
  );
}
