"use client";

import { useSyncExternalStore } from "react";

/**
 * A VIP member's link, remembered on the member's own device so the menu's
 * VIP item leads back to their collection (the user, 2026-10-19: a member who
 * pressed "Projects" landed on the public site with no way back). The link is
 * already in that browser's history; this keeps no more than the history
 * does, and nothing leaves the device. A broker's own look (`?preview`) is
 * never remembered, and a revoked link forgets it.
 */
const KEY = "adress-vip-member";
const ID = /^[A-Za-z0-9]{12}$/;

export function rememberVipLink(id: string) {
  try {
    if (!ID.test(id) || new URLSearchParams(window.location.search).has("preview")) return;
    localStorage.setItem(KEY, id);
  } catch { /* Private windows and blocked storage simply do not remember. */ }
}
export function forgetVipLink() {
  try { localStorage.removeItem(KEY); } catch { /* Nothing to forget. */ }
}
/** null on the server and through hydration, so the menu renders the same twice. */
export function useRememberedVipLink() {
  return useSyncExternalStore(subscribe, read, () => null);
}
function read() {
  try { const stored = localStorage.getItem(KEY); return stored && ID.test(stored) ? stored : null; } catch { return null; }
}
function subscribe(changed: () => void) {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}
