"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * The visitor's reduced-motion preference, hydration-safe.
 *
 * Use this and not `useReducedMotion` from `motion/react`. Motion's hook
 * answers `null` on the server and the real preference on the client's very
 * first render, so for anyone with the setting on, the two renders that
 * hydration compares disagree. React does not patch attributes after a
 * mismatch, and the server's version wins: measured 2026-09-24 with the
 * setting emulated, every `WordReveal` heading on the site stayed masked
 * below its own clip - the title of every section invisible, for exactly the
 * visitors who asked for a calmer page. Older visitors turn the setting on
 * more than most, and this site sells to them.
 *
 * This answers `false` on the server and through hydration, like
 * `useHydrated`, and the real value on the render after. The first paint is
 * the animated markup for everyone; a visitor with the setting on gets the
 * still version one render later, and it follows the setting live if they
 * change it with the page open.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
