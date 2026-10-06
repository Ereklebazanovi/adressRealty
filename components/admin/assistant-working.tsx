"use client";
import { useEffect, useState } from "react";
import type { AssistantEvent } from "@/lib/assistant/types";

/** Completed entries reflect returned evidence and validated tool results.
 * Elapsed time never fabricates a stage or a percentage of model work. */
export type AssistantWork = Extract<AssistantEvent, { type: "work" }>;
export function AssistantWorking({ steps, message }: { steps: AssistantWork[]; message: string }) {
  const [started] = useState(() => Date.now()), [seconds, setSeconds] = useState(0);
  useEffect(() => { const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000); return () => clearInterval(timer); }, [started]);
  return <div role="status" className="space-y-2 rounded-xl border border-rule bg-cream/40 px-4 py-3 text-sm text-petrol/80">
    <ul className="space-y-2">{steps.length ? steps.map(step => <li key={step.id} className="flex items-start gap-2"><span aria-hidden="true" className={step.status === "working" ? "inline-block motion-safe:animate-spin" : "text-brand-700"}>{step.status === "done" ? "✓" : "⟳"}</span><span className="min-w-0 break-words">{step.label}</span></li>) : <li className="flex gap-2"><span aria-hidden="true" className="motion-safe:animate-spin">⟳</span>{message || "პროექტის შემოწმება"}</li>}</ul>
    <p className="text-xs text-petrol/70">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} · ჩვეულებრივ 1-3 წუთს გრძელდება</p>
  </div>;
}
