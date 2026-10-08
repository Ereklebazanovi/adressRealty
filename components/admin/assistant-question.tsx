"use client";

import { useState } from "react";
import type { DraftQuestion } from "@/lib/project-draft";
import { questionChoices } from "@/lib/assistant-questions";

/** Recording an answer does not start reading or silently edit project facts.
 * The explicit free action is useful while the conversation is interrupted. */
export function AssistantQuestion({ question, disabled, onAnswer }: {
  question: DraftQuestion; disabled: boolean; onAnswer(id: string, answer: string): void;
}) {
  const [answer, setAnswer] = useState("");
  return <form onSubmit={e => { e.preventDefault(); onAnswer(question.id, answer); }} className="space-y-3 rounded-xl border border-rule bg-surface-2 p-4">
    <label className="block text-sm leading-relaxed">{question.question}<textarea aria-label={`პასუხი: ${question.question}`} value={answer} onChange={e => setAnswer(e.target.value)} maxLength={2000} rows={2} disabled={disabled} className="mt-3 w-full resize-y rounded-lg border border-rule bg-surface px-3 py-2 text-sm outline-none focus:border-brand-600"/></label>
    <div className="flex flex-wrap gap-2">{questionChoices(question).map(choice => <button key={choice} type="button" disabled={disabled} onClick={() => onAnswer(question.id, choice)} className="rounded-lg border border-rule bg-surface px-3 py-2 text-xs disabled:opacity-50">{choice}</button>)}</div>
    <button type="submit" disabled={disabled || !answer.trim()} className="rounded-lg border border-rule bg-surface px-3 py-2 text-xs font-medium text-brand-700 disabled:opacity-50">პასუხის შენახვა (უფასო)</button>
  </form>;
}
