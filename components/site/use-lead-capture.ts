"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "./locale-context";
import type { LeadInput } from "@/lib/leads";

/**
 * Click-to-lead capture.
 *
 * Every enquiry button calls this in its `onClick` and then lets the browser
 * follow the link as normal. The rules it has to obey, in order:
 *
 *  1. It must never delay or cancel the navigation. A visitor going to
 *     WhatsApp goes to WhatsApp, whatever Firestore is doing.
 *  2. It must survive the page being torn down — a `tel:` link or a popup
 *     blocker can unload the document before a normal `fetch` has flushed.
 *
 * Which is what `navigator.sendBeacon` is for: the request is handed to the
 * browser, which keeps it alive past unload, and the response is discarded.
 * `fetch(..., { keepalive: true })` is the fallback for the same guarantee.
 */

/** `locale` and `path` are read from context, not passed in at each call. */
export type LeadCaptureInput = Omit<LeadInput, "locale" | "path">;

const ENDPOINT = "/api/leads";

/**
 * A double-tap, or a second click after a popup blocker swallowed the first,
 * is one intent — not two leads. Anything longer is a real second enquiry and
 * is recorded, so a visitor returning later still shows up twice.
 */
const DEDUPE_MS = 15_000;

/** Module scope, so it is shared across every button on the page. */
const lastSent = new Map<string, number>();

function isDuplicate(fingerprint: string) {
  const now = Date.now();
  const previous = lastSent.get(fingerprint);
  if (previous !== undefined && now - previous < DEDUPE_MS) return true;

  lastSent.set(fingerprint, now);
  // The map is only ever as large as the buttons a visitor actually pressed,
  // but expired keys are dropped anyway so a long session cannot grow it.
  for (const [key, at] of lastSent) {
    if (now - at >= DEDUPE_MS) lastSent.delete(key);
  }
  return false;
}

function send(payload: LeadInput) {
  const body = JSON.stringify(payload);

  if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
    // The type on the Blob is what makes it arrive as JSON rather than as
    // `text/plain;charset=UTF-8`, which is the default for a beacon.
    const blob = new Blob([body], { type: "application/json" });
    // Returns false when the browser refuses to queue it (payload too large,
    // queue full) — in which case fall through to fetch.
    if (navigator.sendBeacon(ENDPOINT, blob)) return;
  }

  void fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Swallowed on purpose. A lost lead is a reporting gap, not something to
    // surface to a visitor who is already halfway to WhatsApp.
  });
}

export function useLeadCapture() {
  const { locale } = useLocale();
  const pathname = usePathname();

  return useCallback(
    (input: LeadCaptureInput) => {
      const payload: LeadInput = { ...input, locale, path: pathname };

      // The message is excluded from the fingerprint: it is derived from the
      // same project, unit and locale, so including it would only make two
      // identical clicks look different after a re-render.
      const fingerprint = [
        payload.channel,
        payload.placement,
        payload.path,
        payload.project?.slug ?? "",
        payload.unit?.name ?? "",
      ].join("|");

      // The bio hub is click analytics: its links are distinct actions even
      // when pressed twice quickly, unlike a duplicate enquiry tap.
      if (payload.placement !== "links" && isDuplicate(fingerprint)) return;

      try {
        send(payload);
      } catch {
        // Same reasoning as above: capture is best-effort, always.
      }
    },
    [locale, pathname],
  );
}
