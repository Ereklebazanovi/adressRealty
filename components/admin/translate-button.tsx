"use client";

import { AlertTriangle, Check, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { Button } from "./ui";
import { ui } from "./copy";
import { useTranslate, type TranslateTarget } from "./use-translate";

/**
 * "Fill the other four languages", and what it says afterwards.
 *
 * One component for both places it appears — the texts panel and the
 * apartments — so the warning cannot end up attached to one of them and not
 * the other. That warning is the point of the control as much as the button
 * is: what comes back is a draft, and the moment it stops being labelled as
 * one is the moment a mistranslation reaches a project page.
 *
 * The caller owns the writing-back. This knows which languages are empty and
 * nothing else about what it is filling.
 */
export function TranslateButton({
  targets,
  source,
  onApply,
  label = ui.translateAction,
  disabled = false,
}: {
  targets: TranslateTarget[];
  /** The language being translated *from* — the form's active one. */
  source: Locale;
  onApply: (filled: { id: string; locale: Locale; text: string }[]) => void;
  label?: string;
  disabled?: boolean;
}) {
  const { state, run } = useTranslate();
  const busy = state.phase === "busy";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => void run(targets, source, onApply)}
          disabled={disabled || busy}
          busy={busy}
          title={ui.translateOnlyEmpty}
          icon={<Sparkles className="size-3.5" />}
        >
          {busy ? ui.translateBusy : label}
        </Button>

        {state.phase === "done" && (
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.76rem]">
            <span className="inline-flex items-center gap-1.5 text-[#15803d] dark:text-[#6ee7a0]">
              <Check className="size-3.5 shrink-0" />
              {ui.translateDone(state.filled)}
            </span>
            {/* A language that did not come back is left empty rather than
                half-written, so this is a note and not an error. */}
            {state.failed > 0 && (
              <span className="text-petrol/80">
                · {ui.translateSomeFailed(state.failed)}
              </span>
            )}
          </span>
        )}

        {state.phase === "error" && (
          <span className="inline-flex items-center gap-1.5 text-[0.76rem] text-danger">
            <AlertTriangle className="size-3.5 shrink-0" />
            {state.message}
          </span>
        )}
      </div>

      {/* Shown once something has actually been written, where the broker is
          looking when they go to read it. */}
      {state.phase === "done" && state.filled > 0 && (
        <p className="mt-2 rounded-md border border-[#e5b64a]/40 bg-[#e5b64a]/[0.08] px-2.5 py-2 text-[0.74rem] leading-relaxed text-petrol/80">
          {ui.translateWarning}
        </p>
      )}
    </div>
  );
}
