import type { DraftQuestion, ProjectDraft } from "./project-draft";

/** A picture decision may wait while factual corrections are confirmed.
 * Publication still validates real photos and numbered drawing evidence;
 * an unanswered choice never authorizes replacing the existing pictures. */
export function pictureQuestion(question: DraftQuestion) {
  return /(?:^|[-_])(?:drawings?|pictures?|photos?|images?)(?:[-_]|$)/iu.test(question.id)
    || (/ნახაზ|სურათ|ფოტო|drawing|picture|photo|image/iu.test(question.question)
      && /შევცვალ|დავტოვ|დავამატ|შევინარჩუნ|განვაახლ|ჩავანაცვლ|replace|retain|keep|upload/iu.test(question.question));
}
export function questionChoices(question: DraftQuestion) {
  if (question.id === "drawing-area-labels") return ["ძველი ნახაზები დარჩეს", "ნახაზები შევცვალოთ"];
  const alternatives = question.question.replace(/[?？]+$/, "").split(/\s+(?:თუ|or|или)\s+/iu);
  return alternatives.length === 2 && alternatives.every(a => a.length > 0 && a.length <= 60) ? alternatives : [];
}
export function confirmationProject(draft: ProjectDraft) {
  const base = draft.base?.project;
  if (!base || !draft.questions.some(q => q.answer === null && pictureQuestion(q))) return draft.project;
  return { ...draft.project, image: base.image, imageAlt: base.imageAlt, gallery: base.gallery, layoutImages: base.layoutImages,
    plans: draft.project.plans.map(plan => ({ ...plan, planImage: base.plans.find(p => p.id === plan.id || p.boardPlan && p.boardPlan === plan.boardPlan)?.planImage ?? "" })) };
}
export function pictureNotice(transcript: { role: "user" | "assistant"; text: string; files?: string[] }[], seen: string[], turnKey: string, reply: string, failed: boolean) {
  return { transcript: failed && seen.includes(turnKey) ? transcript : [...transcript, { role: "assistant" as const, text: reply }],
    seen: failed ? [...new Set([...seen, turnKey])] : seen };
}
