import { AI_IMPORT_CAP_USD, type AiExtraction, type AiUsage, type PackagePart } from "./ai-import";

/** The office approves once. This sequential runner never retries a paid call,
 * keeps all step results for the final comparison, and reports a disconnected
 * call's reserved cost even when no receipt reached the browser.
 */
export type QuoteResult = { ticket: string; reserve: number; input: number; maxOutput: number };
export type ReadResult = { extraction?: AiExtraction; usage: AiUsage; cost: number | null; reserved?: number; run: string; error?: string };
export type PackageEstimate = { ticket: string; runs: { indices: number[]; ticket: string; ceiling: number }[]; reconciliation: number; ceiling: number; steps: number; quotes: QuoteResult[] };
export async function runApprovedPackage(estimate: PackageEstimate, parts: PackagePart[], files: { id: string; name: string }[], transport: {
  read: (body: Record<string, unknown>) => Promise<ReadResult>;
  quote: (body: Record<string, unknown>) => Promise<QuoteResult>;
  begin: (body: Record<string, unknown>) => Promise<{ ticket: string; ceiling: number }>;
}, progress: (step: number, steps: number, part?: PackagePart) => void, cost: (paid: number, unknown: number) => void) {
  let spent = 0, unknown = 0, pendingReserve = 0;
  const extractions: AiExtraction[] = [], completed: string[] = [];
  const receive = (r: ReadResult) => {
    const reserved = pendingReserve; pendingReserve = 0;
    if (r.cost === null) unknown += r.reserved ?? reserved; else spent += r.cost;
    cost(spent, unknown);
    if (r.error || !r.extraction || r.cost === null) throw new Error(r.error || "ნაწილი ვერ წავიკითხეთ. ავტომატურად არ გავიმეორებთ.");
    return r.extraction;
  };
  try {
    for (const [n, step] of estimate.runs.entries()) {
      let run = step.ticket;
      for (const i of step.indices) {
        const part = parts[i], quote = estimate.quotes[i];
        progress(n + 1, estimate.steps, part);
        pendingReserve = quote.reserve;
        const r = await transport.read({ action: "read", part, quote: quote.ticket, run });
        extractions.push(receive(r)); run = r.run;
      }
      completed.push(run);
    }
    progress(estimate.steps, estimate.steps);
    const payload = { kind: "reconcile", files, extractions };
    const quote = await transport.quote({ action: "quote", ...payload });
    if (quote.reserve > estimate.reconciliation || spent + unknown + quote.reserve > estimate.ceiling || quote.reserve > AI_IMPORT_CAP_USD * 1_000_000) throw new Error("შედარების მაქსიმალური ხარჯი თავდაპირველ შეფასებას აღემატება. წაკითხვა შეჩერებულია; მოხსენით არასაჭირო გვერდები და თავიდან შეაფასეთ.");
    const run = await transport.begin({ action: "begin", kind: "reconcile", quotes: [quote.ticket], package: estimate.ticket, completed });
    pendingReserve = quote.reserve;
    const final = receive(await transport.read({ action: "read", ...payload, quote: quote.ticket, run: run.ticket }));
    return { extractions, final, paid: spent, unknown };
  } catch (e) {
    if (pendingReserve) { unknown += pendingReserve; cost(spent, unknown); }
    throw e;
  }
}
