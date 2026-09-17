"use client";

import type { User } from "firebase/auth";

/**
 * Ask the site to drop its cached reads.
 *
 * Called after every save in the panel. The site's showcase and settings are
 * prerendered with an hour-long revalidate window; this is what makes an edit
 * visible in seconds instead.
 *
 * Deliberately never throws and never reports success as a boolean the caller
 * has to handle as an error: the save already happened. A failed refresh means
 * the change lands within the hour instead of now, which is a delay, not a
 * lost edit — so the panel says that rather than implying the save failed.
 */
export type RefreshResult = "refreshed" | "delayed";

export async function refreshSite(user: User | null): Promise<RefreshResult> {
  if (!user) return "delayed";

  try {
    // Not forced: a cached token is valid for an hour and `accounts:lookup`
    // on the server rejects an expired one anyway, in which case the panel
    // reports a delay and the window takes over.
    const idToken = await user.getIdToken();

    const response = await fetch("/api/revalidate", {
      method: "POST",
      headers: { authorization: `Bearer ${idToken}` },
    });
    return response.ok ? "refreshed" : "delayed";
  } catch {
    return "delayed";
  }
}
