/** Compare visible wording, not question IDs or list punctuation. This keeps
 * model text plus recorded office questions from displaying the same ask twice. */
export const officeTextKey = (text: string) => text.normalize("NFKC").toLowerCase().replace(/^\s*(?:[-*•✓]|\d+[.)])\s*/u, "").replace(/[\p{P}\p{S}\s]+/gu, " ").trim();
export function uniqueOfficeReply(text: string) {
  const seen = new Set<string>();
  return text.split(/\n|(?<=[?？])\s+(?=\S)/u).filter(line => {
    const key = officeTextKey(line);
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function replyWithQuestions(reply: string, questions: readonly string[]) {
  let text = uniqueOfficeReply(reply);
  for (const question of questions) if (!officeTextKey(text).includes(officeTextKey(question))) text += `${text ? "\n\n" : ""}${question}`;
  return uniqueOfficeReply(text);
}
