import { AI_IMPORT_CAP_USD, AI_MAX_OUTPUT, AI_MAX_PARTS, maxCostMicroUsd } from "./ai-import";

/** One approval covers extraction steps and ONE comparison of the whole package.
 * Reserving a comparison per step both wasted the allowance and hid conflicts
 * between PDFs. Keep the final comparison separate, including all possible output.
 */
export const AI_PACKAGE_CAP_USD = 10;
export const AI_MAX_PACKAGE_PARTS = 240;
export type CostQuote = { reserve: number; maxOutput: number };
export function planPackageRuns(quotes: readonly CostQuote[], previousInput = 0) {
  if (!quotes.length || quotes.length > AI_MAX_PACKAGE_PARTS || quotes.some(q => !Number.isSafeInteger(q.reserve) || q.reserve <= 0 || !Number.isInteger(q.maxOutput) || q.maxOutput <= 0 || q.maxOutput > AI_MAX_OUTPUT)) throw new Error("აირჩიეთ წასაკითხი გვერდები და თავიდან შეაფასეთ.");
  if(!Number.isSafeInteger(previousInput) || previousInput<0) throw new Error("წაკითხული შედეგები ვერ შემოწმდა.");
  const reconciliation = maxCostMicroUsd(quotes.reduce((n, q) => n + q.maxOutput, 0) + previousInput + 6000, 8000);
  const ceiling = quotes.reduce((n, q) => n + q.reserve, 0) + reconciliation;
  if (ceiling > AI_PACKAGE_CAP_USD * 1_000_000) throw new Error("პაკეტის მაქსიმალური ხარჯი $10.00-ს აღემატება. ქვემოთ გვერდების არჩევაში მოხსენით არასაჭირო გვერდები და თავიდან შეაფასეთ.");
  const cap = AI_IMPORT_CAP_USD * 1_000_000;
  if (reconciliation > cap || quotes.some(q => q.reserve > cap)) throw new Error("ერთ ნაბიჯში წაკითხვა $3.00-ს აღემატება. ქვემოთ გვერდების არჩევაში მოხსენით არასაჭირო გვერდები და თავიდან შეაფასეთ.");
  const runs: { indices: number[]; ceiling: number }[] = [];
  for (const [i, quote] of quotes.entries()) {
    let run = runs.at(-1);
    if (!run || run.ceiling + quote.reserve > cap || run.indices.length >= AI_MAX_PARTS) {
      run = { indices: [], ceiling: 0 }; runs.push(run);
    }
    run.indices.push(i); run.ceiling += quote.reserve;
  }
  return { runs, reconciliation, ceiling, steps: runs.length + 1 };
}
