import "server-only";
import { firebaseConfig } from "./config";
import { hashPayload, signTicket, type Quote, type RunTicket } from "../ai-import-server";

/**
 * Only counters and one-use receipt hashes are stored, never developer files.
 * The broker's own token writes these, just like the rest of the panel. A
 * read-only VIP service account must never be promoted to a writer for AI.
 * Atomic preconditions make a replay fail even on another Vercel instance.
 */
export async function claimAiCall(uid: string, token: string, quote: Quote, run: RunTicket) {
  const { projectId } = firebaseConfig();
  const root = `projects/${projectId}/databases/(default)/documents`;
  const api = `https://firestore.googleapis.com/v1/${root}`;
  const name = `${root}/aiImportUsage/${uid}`;
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const previous = await fetch(`${api}/aiImportUsage/${uid}`, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!previous.ok && previous.status !== 404) throw new Error("წაკითხვის ხარჯის კონტროლი ჯერ მზად არ არის. დაუკავშირდით ოფისის პასუხისმგებელ პირს.");
  const old = previous.ok ? await previous.json() : null;
  const hour = Math.floor(Date.now() / 3_600_000);
  const oldHour = Number(old?.fields?.hour?.integerValue ?? 0), oldCount = Number(old?.fields?.count?.integerValue ?? 0);
  const count = oldHour === hour ? oldCount + 1 : 1;
  if (count > 30) throw new Error("ამ საათში ბევრი ფაილი წაიკითხეთ. ცოტა მოგვიანებით გააგრძელეთ.");
  // Claim the current run ticket as well: two different quote nonces cannot
  // fork a budget chain and each spend the same remaining allowance.
  const receipt = hashPayload({ run: signTicket(run) });
  const result = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`, {
    method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ writes: [
      { update: { name, fields: { hour: { integerValue: String(hour) }, count: { integerValue: String(count) } } }, currentDocument: old ? { updateTime: old.updateTime } : { exists: false } },
      { update: { name: `${name}/claims/${quote.nonce}`, fields: { run: { stringValue: run.id }, reserve: { integerValue: String(quote.reserve) } } }, currentDocument: { exists: false } },
      { update: { name: `${name}/claims/${receipt}`, fields: { run: { stringValue: run.id }, reserve: { integerValue: String(quote.reserve) } } }, currentDocument: { exists: false } },
    ] }),
  });
  if (!result.ok) throw new Error(result.status === 409 || result.status === 400 ? "ეს წაკითხვა უკვე დაიწყო ან სხვა წაკითხვა მიმდინარეობს. დახარჯვის თავიდან ასაცილებლად აღარ გავიმეორებთ." : "წაკითხვის ხარჯის კონტროლი ჯერ მზად არ არის. დაუკავშირდით ოფისის პასუხისმგებელ პირს.");
}
