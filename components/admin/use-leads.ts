"use client";

import { useEffect, useState } from "react";
import { watchLeads, type LeadRow } from "@/lib/firebase/leads-admin";

type LeadsState = {
  rows: LeadRow[];
  loading: boolean;
  /** Already in Georgian and safe to render — see `describe` below. */
  error: string | null;
};

/**
 * Firestore error codes the broker can actually do something about.
 *
 * `permission-denied` is the one that matters: it means the account signed in
 * successfully but carries no admin grant, which looks identical to "there
 * are no leads" unless it is named.
 */
function describe(error: Error) {
  const code = (error as { code?: string }).code;
  if (code === "permission-denied") {
    return "ამ ექაუნთს პანელზე წვდომა არ აქვს. მიმართეთ ადმინისტრატორს.";
  }
  if (code === "unavailable") {
    return "ბაზასთან კავშირი არ არის. შეამოწმეთ ინტერნეტი.";
  }
  if (code === "failed-precondition") {
    return "ბაზას ინდექსი სჭირდება. იხილეთ კონსოლი.";
  }
  return "ლიდების წაკითხვა ვერ მოხერხდა.";
}

/** Live subscription to the pipeline. Unsubscribes on unmount. */
export function useLeads() {
  const [state, setState] = useState<LeadsState>({
    rows: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    return watchLeads(
      (rows) => setState({ rows, loading: false, error: null }),
      (error) => setState({ rows: [], loading: false, error: describe(error) }),
    );
  }, []);

  return state;
}
