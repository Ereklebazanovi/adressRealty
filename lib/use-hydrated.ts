"use client";

import { useSyncExternalStore } from "react";

/* Never fires — the store has no changes to report. It exists so the hook
   can return a different value on the server than on the client. */
const noopSubscribe = () => () => {};

/**
 * False while rendering on the server and through the first client render,
 * true afterwards.
 *
 * useSyncExternalStore is the hydration-safe way to ask this. The older
 * `useState` + `useEffect` mount flag sets state inside an effect, which
 * React 19's lint rules reject.
 */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
