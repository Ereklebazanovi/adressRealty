"use client";

import { useEffect } from "react";

/**
 * Tell the office the client opened their selection.
 *
 * In the browser and only there, because the server render is also what the
 * WhatsApp preview fetcher sees - and that fetcher runs on the *broker's*
 * phone the moment the link is pasted. A preview never runs this.
 *
 * Three things are not a view, and each is skipped here:
 *
 *  - **The broker looking.** The panel marks its own browser (see
 *    `BROKER_FLAG` in the auth provider), and the panel's preview link adds
 *    `?preview`. Without both, the first "opened" a broker saw would be
 *    their own check that the page looked right.
 *  - **A glance.** The page has to be on screen for `DWELL_MS`. A tab
 *    restored in the background, or a link opened and swiped away, is not
 *    somebody reading apartments.
 *  - **A reload.** Once per browser session: five refreshes are one visit.
 *    A visit on another day still counts, which is the signal worth having.
 *
 * Storage is wrapped in try/catch throughout: a private window or blocked
 * site data throws on access, and the right answer then is to count.
 */

/** Written by the panel on sign-in. Shared with `auth-provider.tsx`. */
export const BROKER_FLAG = "ar:broker";

const DWELL_MS = 2_000;

const seenKey = (id: string) => `ar:seen:${id}`;

function isBrokerOrSeen(id: string): boolean {
  if (new URLSearchParams(window.location.search).has("preview")) return true;
  try {
    if (window.localStorage.getItem(BROKER_FLAG) === "1") return true;
  } catch {}
  try {
    if (window.sessionStorage.getItem(seenKey(id)) === "1") return true;
  } catch {}
  return false;
}

function send(id: string, url: string) {
  try {
    window.sessionStorage.setItem(seenKey(id), "1");
  } catch {}

  // Same delivery as a lead: handed to the browser so it survives the tab
  // closing, with `keepalive` fetch as the fallback when a beacon is refused.
  if (navigator.sendBeacon?.(url)) return;
  void fetch(url, { method: "POST", keepalive: true }).catch(() => {});
}

export function ViewBeacon({
  id,
  endpoint = `/api/selections/${id}/view`,
}: {
  id: string;
  /**
   * Where the view is posted. A selection by default; a VIP member link
   * passes its own (2026-09-27). The dwell, broker and reload rules above
   * are the same for both.
   */
  endpoint?: string;
}) {
  useEffect(() => {
    if (isBrokerOrSeen(id)) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let done = false;

    // Restarted whenever the page comes back into view, and cancelled when
    // it leaves: two seconds of looking, not two seconds of existing.
    const arm = () => {
      clearTimeout(timer);
      if (done || document.visibilityState !== "visible") return;
      timer = setTimeout(() => {
        done = true;
        send(id, endpoint);
      }, DWELL_MS);
    };

    arm();
    document.addEventListener("visibilitychange", arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [id, endpoint]);

  return null;
}
