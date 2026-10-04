import type {PackagePart} from "./ai-import";
import type {PartOutcome} from "./ai-import-flow";
import {unitIdentity} from "./availability-import";

/** Office-facing states are derived from receipts, never guessed from a spinner. */
export type ImportPhase = "ready" | "preparing" | "estimating" | "reading" | "comparing" | "review";
export const importStatus = (phase:ImportPhase,failed=0,hasResults=true) => ({ready:"დაამატეთ ფაილები და შეაფასეთ წაკითხვის ფასი.",preparing:"ფაილები მზადდება, დაელოდეთ.",estimating:"ფასი მოწმდება, დაელოდეთ. წაკითხვა ჯერ არ დაწყებულა.",reading:"იკითხება, დაელოდეთ.",comparing:"წაკითხული ფაილები შედარდება, დაელოდეთ.",review:failed ? `${failed===1 ? "ერთი ნაწილი" : `${failed} ნაწილი`} ვერ წაიკითხა, შეგიძლიათ თავიდან სცადოთ ცალკე.${hasResults ? " წაკითხული შედეგები მზადაა, შეამოწმეთ." : " წაკითხული შედეგი ჯერ არ არის."}` : hasResults ? "მზადაა, შეამოწმეთ." : "დარჩენილი გვერდების ფასი შეაფასეთ და გააგრძელეთ."})[phase];
export function dollars(micro:number,maximum=false) {
  const cents=(maximum ? Math.ceil : Math.round)(Math.max(0,micro)/10_000);
  return `$${(cents/100).toFixed(2)}`;
}
export function elapsedLabel(milliseconds:number) {
  const seconds=Math.floor(Math.max(0,milliseconds)/1000);
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
}
export function keepPartOutcome(previous:PartOutcome|undefined,next:PartOutcome):PartOutcome {
  if(previous?.status==="done" && previous.extraction && !next.extraction)return previous;
  return {...next,...(!next.extraction && previous?.extraction ? {extraction:previous.extraction} : {}),paid:(previous?.paid??0)+next.paid,unknown:(previous?.unknown??0)+next.unknown};
}
export function recoverPartOutcomes(reads:Record<string,PartOutcome>) {
  return Object.fromEntries(Object.entries(reads).map(([id,r])=>[id,r.status==="reading" ? {...r,status:"failed" as const,unknown:r.unknown+r.reserve,error:"წაკითხვისას გვერდი დაიხურა. წინა შედეგები შენარჩუნებულია; ამ გვერდის ზუსტი ხარჯი უცნობია."} : r]));
}
export function fileReadProgress(parts:readonly PackagePart[],reads:Record<string,PartOutcome>) {
  const outcomes=parts.map(p=>reads[p.id]);
  const found=new Set(outcomes.flatMap(r=>r?.extraction?.units.map(unitIdentity)??[])).size;
  const failed=outcomes.filter(r=>r?.status==="failed").length;
  const done=outcomes.filter(r=>r?.status==="done").length;
  const state=outcomes.some(r=>r?.status==="reading") ? "reading" : failed ? "failed" : parts.length>0 && done===parts.length ? "done" : "waiting";
  return {found,failed,done,total:parts.length,state,label:state==="reading" ? "იკითხება" : state==="failed" ? `ვერ დასრულდა · ${found} ბინა უკვე წაკითხულია` : state==="done" ? `მზადაა · ${found} ბინა` : done ? `ელოდება · ${done} / ${parts.length} გვერდი წაკითხულია` : "ელოდება"};
}
