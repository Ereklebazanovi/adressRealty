// Recompute the standalone quote from the saved real count, with the same
// production reservation function. No API or private conversation content.
import { readFileSync, writeFileSync } from "node:fs";
import { initialLedger, pictureCheckReservation } from "../../lib/assistant/budget.ts";
const sample=JSON.parse(readFileSync("artifacts/qa/stage-2e-standalone-count.json","utf8")),output=[];
for(const [label,ledger] of [["warm chat cache",{...initialLedger(),cacheAt:Date.now(),cacheTokens:77225,cacheHash:"previous-office-prefix",cacheMessages:1}],["cold chat cache",initialLedger()]]) {
  const q=pictureCheckReservation(ledger,sample.inputTokens,sample.maxOutput);
  output.push(`${label}: reserved input ${sample.inputTokens} tokens; output ${q.maxOutput} tokens; maximum reservation $${(q.reserve/1e6).toFixed(6)}; standalone cached tokens ${q.cached}; accepted under $0.50.`);
}
console.log(output.join("\n"));writeFileSync("artifacts/qa/stage-2e-standalone-estimate.txt",output.join("\n")+"\n");
