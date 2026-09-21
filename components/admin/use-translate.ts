"use client";

import { useState } from "react";
import { locales, type Locale, type Localized } from "@/lib/i18n";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * The panel's side of `/api/translate`.
 *
 * Two rules live here rather than in each button, because both are the kind of
 * thing that gets forgotten in the second caller:
 *
 *  - **A written language is never overwritten.** Only empty slots are asked
 *    for and only empty slots are filled, so pressing the button twice cannot
 *    undo an edit the broker made in between. It also means the button is
 *    safe to press on a half-translated project.
 *  - **Nothing is silently partial.** What came back and what did not are both
 *    counted, and the caller shows the tally — a language that failed stays
 *    empty, which the checklist already knows how to talk about.
 */

export type TranslateState =
  | { phase: "idle" }
  | { phase: "busy" }
  | { phase: "done"; filled: number; failed: number }
  | { phase: "error"; message: string };

/** One localized value the caller wants filled in, and where to put it back. */
export type TranslateTarget = {
  /** Unique within one press. The caller decodes it in `apply`. */
  id: string;
  value: Localized;
};

type ApiResult = {
  id: string;
  translations: Partial<Record<Locale, string>>;
  failed: Locale[];
};

export function useTranslate() {
  const { user } = useAuth();
  const [state, setState] = useState<TranslateState>({ phase: "idle" });

  /**
   * Fill every empty language of every target, from `source`.
   *
   * `apply` receives only the slots that actually came back, keyed by the same
   * id the caller supplied — so a caller holding an array of apartments can
   * write each name home without this hook knowing what an apartment is.
   */
  async function run(
    targets: TranslateTarget[],
    source: Locale,
    apply: (filled: { id: string; locale: Locale; text: string }[]) => void,
  ) {
    if (state.phase === "busy") return;

    const items = targets
      .filter((target) => target.value[source].trim())
      .map((target) => ({ id: target.id, text: target.value[source] }));

    if (items.length === 0) {
      setState({ phase: "error", message: ui.translateNothing });
      return;
    }

    // Asked for once, for the union of what is missing. A language already
    // written on one field but not another is still requested for the second.
    const wanted = locales.filter(
      (locale) =>
        locale !== source &&
        targets.some(
          (target) => target.value[source].trim() && !target.value[locale].trim(),
        ),
    );
    if (wanted.length === 0) {
      setState({ phase: "error", message: ui.translateAlreadyFull });
      return;
    }

    if (!user) {
      setState({ phase: "error", message: ui.uploadNoSession });
      return;
    }

    setState({ phase: "busy" });
    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ source, targets: wanted, items }),
      });

      const body = (await response.json().catch(() => null)) as
        | { ok?: boolean; results?: ApiResult[]; error?: string }
        | null;

      if (!response.ok || !body?.ok || !Array.isArray(body.results)) {
        setState({
          phase: "error",
          message:
            response.status === 401 || response.status === 403
              ? ui.uploadNoAccess
              : ui.translateFailed,
        });
        return;
      }

      const byId = new Map(targets.map((target) => [target.id, target.value]));
      const filled: { id: string; locale: Locale; text: string }[] = [];
      let failed = 0;

      for (const result of body.results) {
        const current = byId.get(result.id);
        if (!current) continue;

        for (const [locale, text] of Object.entries(result.translations)) {
          // Checked again against the value as it stands now: the request took
          // seconds, and the broker may have typed into one of these boxes
          // while it was in flight. Theirs wins.
          if (!text || current[locale as Locale].trim()) continue;
          filled.push({ id: result.id, locale: locale as Locale, text });
        }
        failed += result.failed.filter(
          (locale) => !current[locale].trim(),
        ).length;
      }

      apply(filled);
      setState({ phase: "done", filled: filled.length, failed });
    } catch {
      setState({ phase: "error", message: ui.translateFailed });
    }
  }

  return { state, run };
}
