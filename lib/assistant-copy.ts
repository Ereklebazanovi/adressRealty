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

/** Keep the confirmation in the ordinary text transcript so colleagues and
 * reloads see the outcome too. VIP has no ordinary public project route. */
export function confirmedProjectHref(slug: string, visibility: "public" | "vip") {
  return visibility === "vip" ? `/admin/projects/${slug}` : `/ka/projects/${slug}`;
}
export function confirmationReply(slug: string, visibility: "public" | "vip", refreshed: "refreshed" | "delayed") {
  const message = refreshed === "delayed"
    ? "პროექტი დადასტურებულია. საიტზე განახლება ცოტა მოგვიანებით გამოჩნდება."
    : "პროექტი საიტზე განახლდა.";
  return `${message}\n${confirmedProjectHref(slug, visibility)}`;
}
export function confirmationLink(text: string) {
  const match = text.match(/\n(\/(?:ka\/projects|admin\/projects)\/[a-z0-9-]{1,80})$/);
  return match ? { text: text.slice(0, match.index), href: match[1], label: match[1].startsWith("/admin/") ? "VIP პროექტის გახსნა ოფისისთვის" : "პროექტის ნახვა საიტზე" } : null;
}
