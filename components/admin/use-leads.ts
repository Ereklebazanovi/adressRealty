"use client";

import { useEffect, useState } from "react";
import { watchLeads, type LeadRow } from "@/lib/firebase/leads-admin";

/**
 * The pipeline, as two live subscriptions.
 *
 * Two rather than one because the limit has to apply per half: form enquiries
 * are outnumbered roughly ten to one by WhatsApp click-throughs on a site
 * carrying paid traffic, so a shared window filled with click-throughs and
 * quietly truncated the one list a broker actually works from. See
 * `watchLeads`.
 *
 * Both halves report into the same state so the screen has one loading flag
 * and one error, and neither half can render against a stale copy of the
 * other.
 */

export type LeadsState = {
  /** `channel === "form"`: somebody typed a name and a number. */
  requests: LeadRow[];
  /** The click-throughs. Statistics, not tasks. */
  activity: LeadRow[];
  loading: boolean;
  /** Already in Georgian and safe to render — see `describe`. */
  error: string | null;
  /**
   * The Firebase console URL Firestore hands back when an index is missing.
   *
   * Surfaced rather than logged, because the person who sees this error is
   * the person who can fix it in one click, and "see the console" is an
   * instruction that assumes they know which console and where in it.
   */
  indexUrl: string | null;
};

/** Firestore error codes the broker can actually do something about. */
function describe(error: Error) {
  const code = (error as { code?: string }).code;
  if (code === "permission-denied") {
    return "ამ ექაუნთს პანელზე წვდომა არ აქვს. მიმართეთ ადმინისტრატორს.";
  }
  if (code === "unavailable") {
    return "ბაზასთან კავშირი არ არის. შეამოწმეთ ინტერნეტი.";
  }
  if (code === "failed-precondition") {
    return "ბაზას ინდექსი სჭირდება - ერთხელ უნდა შეიქმნას. ბმული ქვემოთაა.";
  }
  return "მოთხოვნების წაკითხვა ვერ მოხერხდა.";
}

/**
 * Pull the console link out of the message Firestore writes.
 *
 * The SDK puts it in prose - "The query requires an index. You can create it
 * here: https://…" - and there is no field for it. A regex over the message
 * is fragile in the ordinary case and free in this one: if the wording ever
 * changes the link simply does not appear, and the error text still says what
 * is wrong.
 */
function indexLinkFrom(error: Error): string | null {
  const match = /https:\/\/console\.firebase\.google\.com\/\S+/.exec(
    error.message ?? "",
  );
  return match ? match[0].replace(/[).,]+$/, "") : null;
}

export function useLeads(): LeadsState {
  const [requests, setRequests] = useState<LeadRow[] | null>(null);
  const [activity, setActivity] = useState<LeadRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [indexUrl, setIndexUrl] = useState<string | null>(null);

  useEffect(() => {
    const fail = (error: Error) => {
      setError(describe(error));
      setIndexUrl(indexLinkFrom(error));
    };

    /*
     * A malformed query throws synchronously, inside `query(...)` and before
     * `onSnapshot` ever subscribes — which is exactly what happened once
     * already here: an inequality filter ordered by a different field is
     * rejected by the SDK on construction, not by the server on a round
     * trip. Uncaught, that exception never reaches `onError`, this effect
     * has no error boundary above it, and the screen is left showing
     * "loading" forever with nothing in the console pointing a broker at
     * why. Caught here, the same mistake reads as an error on screen instead.
     */
    let stopRequests = () => {};
    let stopActivity = () => {};
    try {
      stopRequests = watchLeads(
        "requests",
        (rows) => {
          setRequests(rows);
          setError(null);
        },
        fail,
      );
      stopActivity = watchLeads("activity", setActivity, fail);
    } catch (thrown) {
      fail(thrown instanceof Error ? thrown : new Error(String(thrown)));
    }

    return () => {
      stopRequests();
      stopActivity();
    };
  }, []);

  return {
    requests: requests ?? [],
    activity: activity ?? [],
    // Loading until both have answered: a screen that renders one half while
    // the other is still empty invites a broker to read "0" as a fact.
    loading: requests === null || activity === null,
    error,
    indexUrl,
  };
}
