import { AI_IMPORT_CAP_USD, type AiExtraction, type AiUsage, type PackagePart } from "./ai-import";

/** A receipt is checkpointed before the next paid call. A failed page is an
 * outcome, not an exception that destroys earlier work. Retries are separate
 * approvals and never replay a successful page or silently repeat a charge.
 */
export type QuoteResult = { ticket: string; reserve: number; input: number; maxOutput: number };
export type ReadResult = { extraction?: AiExtraction; usage: AiUsage; cost: number | null; reserved?: number; run: string; error?: string };
export type PartOutcome = { id: string; status: "waiting" | "reading" | "done" | "failed"; reserve: number; paid: number; unknown: number; extraction?: AiExtraction; error?: string };
export type PackageEstimate = { ticket: string; runs: { indices: number[]; ticket: string; ceiling: number }[]; reconciliation: number; ceiling: number; steps: number; quotes: QuoteResult[] };
export type ImportTransport = {
  read: (body: Record<string, unknown>) => Promise<ReadResult>;
  quote: (body: Record<string, unknown>) => Promise<QuoteResult>;
  begin: (body: Record<string, unknown>) => Promise<{ ticket: string; ceiling: number }>;
};
export const partLabel = (part: Pick<PackagePart,"name"|"page">) => `${part.name}${part.page ? ` · გვერდი ${part.page}` : ""}`;
const safeFailure = (e: unknown) => e instanceof Error && /^[\u10a0-\u10ff]/.test(e.message) ? e.message : "კავშირი შეწყდა. შეგიძლიათ ეს გვერდი ცალკე თავიდან სცადოთ.";

async function readOne(part: PackagePart, quote: QuoteResult, run: string, transport: ImportTransport, checkpoint: (outcome: PartOutcome) => Promise<void>) {
  await checkpoint({id:part.id,status:"reading",reserve:quote.reserve,paid:0,unknown:0});
  let result: ReadResult;
  try { result=await transport.read({action:"read",part,quote:quote.ticket,run}); }
  catch(e) {
    const outcome:PartOutcome={id:part.id,status:"failed",reserve:quote.reserve,paid:0,unknown:quote.reserve,error:safeFailure(e)};
    await checkpoint(outcome);return {outcome,run,stopped:true};
  }
  const good = !result.error && !!result.extraction && result.cost !== null;
  const outcome:PartOutcome={id:part.id,status:good ? "done" : "failed",reserve:quote.reserve,paid:result.cost??0,unknown:result.cost===null ? result.reserved??quote.reserve : 0,
    ...(result.extraction ? {extraction:result.extraction} : {}),...(!good ? {error:result.error || "ეს გვერდი სრულად ვერ წავიკითხეთ. შეგიძლიათ ცალკე თავიდან სცადოთ."} : {})};
  await checkpoint(outcome);
  return {outcome,run:result.run,stopped:result.cost===null || result.run===run};
}

export async function runApprovedPackage(estimate: PackageEstimate, parts: PackagePart[], files: { id: string; name: string }[], transport: ImportTransport,
  progress: (step: number, steps: number, part?: PackagePart) => void, cost: (paid: number, unknown: number) => void,
  checkpoint: (outcome: PartOutcome) => Promise<void> = async()=>{}, previous: AiExtraction[] = []) {
  let spent=0,unknown=0,stopped=false,comparisonError="";
  const outcomes:PartOutcome[]=[],extractions:AiExtraction[]=[...previous],completed:string[]=[];
  const save=async(outcome:PartOutcome)=>{
    if(outcome.status!=="reading") {
      outcomes.push(outcome);spent+=outcome.paid;unknown+=outcome.unknown;
      if(outcome.extraction)extractions.push(outcome.extraction);
      cost(spent,unknown);
    }
    await checkpoint(outcome);
  };
  let final:AiExtraction|null=null;
  try {
    for(const [n,step] of estimate.runs.entries()) {
      let run=step.ticket;
      for(const i of step.indices) {
        progress(n+1,estimate.steps,parts[i]);
        const result=await readOne(parts[i],estimate.quotes[i],run,transport,save);run=result.run;
        if(result.stopped){stopped=true;break;}
      }
      completed.push(run);if(stopped)break;
    }
    if(!stopped && extractions.length) {
      progress(estimate.steps,estimate.steps);
      const payload={kind:"reconcile",files,extractions};
      const quote=await transport.quote({action:"quote",...payload});
      if(quote.reserve>estimate.reconciliation || spent+unknown+quote.reserve>estimate.ceiling || quote.reserve>AI_IMPORT_CAP_USD*1e6) throw new Error("საერთო შედარება შეფასებულ თანხაში ვერ ეტევა. წაკითხული შედეგები შენარჩუნებულია; შეგიძლიათ მათი შემოწმება.");
      const run=await transport.begin({action:"begin",kind:"reconcile",quotes:[quote.ticket],package:estimate.ticket,completed});
      let r:ReadResult;
      try {r=await transport.read({action:"read",...payload,quote:quote.ticket,run:run.ticket});}
      catch(e){unknown+=quote.reserve;cost(spent,unknown);throw e;}
      spent+=r.cost??0;unknown+=r.cost===null ? r.reserved??quote.reserve : 0;cost(spent,unknown);
      if(r.error || !r.extraction || r.cost===null) throw new Error(r.error || "ფაილების საერთო შედარება ვერ დასრულდა. წაკითხული შედეგები შენარჩუნებულია.");
      final=r.extraction;
    }
  } catch(e) {comparisonError=safeFailure(e);stopped=true;}
  return {extractions,final,outcomes,paid:spent,unknown,stopped,comparisonError};
}

/** Exactly one newly quoted extraction, with its own signed $3.00 run and claims. */
export async function retryPackagePart(part: PackagePart, quote: QuoteResult, transport: ImportTransport, checkpoint: (outcome: PartOutcome)=>Promise<void> = async()=>{}) {
  if(quote.reserve>AI_IMPORT_CAP_USD*1e6) throw new Error("ამ გვერდის წაკითხვა $3.00-ზე მეტია. მცირე ასლი აირჩიეთ.");
  const run=await transport.begin({action:"begin",kind:"extract",quotes:[quote.ticket]});
  return (await readOne(part,quote,run.ticket,transport,checkpoint)).outcome;
}
