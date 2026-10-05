import type { AvailabilityUnit } from "./availability";
import { completeBoard, validateProposedBoard } from "./availability-import";
import { publicPhotosAreOpen, vipPhotosAreProtected } from "./cloudinary";
import type { UnitPlan } from "./data";
import { newPlanId, parseLocalized, parseProjectDoc, PLAN_ID_PATTERN, projectProblems, type ProjectDoc } from "./projects";
import { projectWithBoard } from "./project-board";

/** A new project is private local work until one atomic publication. */
export type ProjectDraft = {
  doc: ProjectDoc;
  plans: (Omit<UnitPlan,"areaSqm"|"priceFromUsd"|"badges"> & {areaSqm:string;priceFromUsd:string;badges:string[]})[];
  numbers: {floors:string;pricePerSqmUsd:string;handoverYear:string;order:string};
  delivered: boolean;
};
export type LocalProjectDraft = {
  version: 1; draft: ProjectDraft; units: AvailabilityUnit[]; fileName: string;
  step: number; withoutBoard: boolean;
  proposedFields?: string[];
};

export const PROJECT_STEPS = [
  {title:"ბინების ცხრილი",hint:"ატვირთეთ Excel ან CSV ცხრილი, შეამოწმეთ ბინების რაოდენობა, ფასები და სტატუსები, შემდეგ გამოიყენეთ მონახაზში."},
  {title:"გეგმარებები",hint:"ფასი და ფართი უკვე დათვლილია. დაამატეთ გეგმარების ნახაზები და სურვილისამებრ შეცვალეთ სახელები."},
  {title:"ფოტოები",hint:"აირჩიეთ მთავარი ფოტო, შემდეგ დაამატეთ პროექტის სხვა ფოტოები. დიდი სურათები ავტომატურად შემცირდება."},
  {title:"პროექტის მონაცემები",hint:"მიუთითეთ სახელი, დეველოპერი, მდებარეობა და დასრულების ვადა. ფაილში არმოცემული ფაქტები გადაამოწმეთ დეველოპერთან."},
  {title:"ტექსტები",hint:"შეავსეთ ქართული ტექსტები და ინფრასტრუქტურა. თარგმნის ღილაკი დანარჩენი ენების მონახაზებს მოამზადებს."},
  {title:"შემოწმება და გამოქვეყნება",hint:"გადაამოწმეთ დარჩენილი საკითხები. მხოლოდ ქვემოთ მოცემული გამოქვეყნების ღილაკი განათავსებს პროექტს საიტზე."},
] as const;

export function projectFromImportedBoard(doc:ProjectDoc,units:AvailabilityUnit[]):ProjectDoc {
  const rates=units.filter(unit=>unit.status==="available" && unit.priceUsd!==null).map(unit=>unit.priceUsd!/unit.areaSqm);
  return projectWithBoard({...doc,
    floors:Math.max(0,...units.map(unit=>unit.floor)),
    // An initial suggestion, visibly editable: source data cannot tell us the
    // developer's advertised market rate or whether higher floors are omitted.
    pricePerSqmUsd:rates.length ? Math.round(Math.min(...rates)) : 0,
  },{units,updatedAt:null});
}

/** Preserve earlier accepted rows even if this review captured an older draft. */
export function mergeDraftImportedBoard(current: readonly AvailabilityUnit[], accepted: readonly AvailabilityUnit[]): AvailabilityUnit[] {
  return completeBoard(current,accepted,"keep");
}

export function newProjectProblems(doc:ProjectDoc,units:AvailabilityUnit[],withoutBoard:boolean,handoverYear:string) {
  const problems=projectProblems(doc);
  if (!units.length && !withoutBoard) problems.push({field:"board",message:"ატვირთეთ და შეამოწმეთ ბინების ცხრილი, ან აირჩიეთ დამატება ცხრილის გარეშე."});
  if (units.length && !validateProposedBoard(units)) problems.push({field:"board",message:"ბინების ცხრილი შესამოწმებელია."});
  if(!doc.handover && doc.status!=="completed") problems.push({field:"handover",message:"მიუთითეთ დასრულების წელი. უკვე დასრულებული პროექტისთვის მონიშნეთ დასრულება და შეცვალეთ მშენებლობის სტატუსიც."});
  if(doc.handover && doc.status==="completed") problems.push({field:"handover",message:"პროექტი დასრულებულად არის მონიშნული. დასრულების ვადაშიც აირჩიეთ „დასრულებულია“."});
  if(doc.handover && (!/^\d{4}$/.test(handoverYear) || Number(handoverYear)<2000 || Number(handoverYear)>2100)) problems.push({field:"handover",message:"მიუთითეთ დეველოპერთან გადამოწმებული დასრულების წელი."});
  if(doc.plans.length>60) problems.push({field:"plans",message:"ერთ პროექტში მაქსიმუმ 60 გეგმარება შეიძლება იყოს."});
  if(doc.visibility==="vip" ? !vipPhotosAreProtected(doc) : !publicPhotosAreOpen(doc)) problems.push({field:"image",message:"ფოტოების წვდომა პროექტის ხილვადობას არ შეესაბამება. თავიდან ატვირთეთ ფოტოები არჩეული ხილვადობით."});
  return problems;
}

/** Validate local storage without throwing away unfinished form fields. */
export function parseLocalProjectDraft(value:unknown):LocalProjectDraft|null {
  if(!value || typeof value!=="object") return null;
  const raw=value as Partial<LocalProjectDraft>;
  if(raw.version!==1 || !raw.draft?.doc || !Array.isArray(raw.draft.plans) || !raw.draft.numbers || !Array.isArray(raw.units)) return null;
  if(raw.units.length && !validateProposedBoard(raw.units)) return null;
  const draft=raw.draft;
  const short=(value:unknown,max=32)=>typeof value==="string" ? value.slice(0,max) : "";
  return {
    version:1,units:raw.units,fileName:short(raw.fileName,200),step:Math.max(0,Math.min(5,Math.round(Number(raw.step)||0))),withoutBoard:raw.withoutBoard===true,
    proposedFields:Array.isArray(raw.proposedFields) ? raw.proposedFields.filter(f=>typeof f==="string" && ["name","developer","location","district","handover","floors","amenities","about","highlight","status","layoutImages"].includes(f)).slice(0,11) : [],
    draft:{
      doc:parseProjectDoc(short(draft.doc.slug,80),draft.doc),delivered:draft.delivered===true,
      numbers:{floors:short(draft.numbers.floors),pricePerSqmUsd:short(draft.numbers.pricePerSqmUsd),handoverYear:short(draft.numbers.handoverYear),order:short(draft.numbers.order)},
      plans:draft.plans.filter(plan=>plan && typeof plan==="object").slice(0,60).map(plan=>({
        id:PLAN_ID_PATTERN.test(plan.id) ? plan.id : newPlanId(),name:parseLocalized(plan.name),
        areaSqm:short(plan.areaSqm),priceFromUsd:short(plan.priceFromUsd),planImage:short(plan.planImage,600),
        badges:Array.isArray(plan.badges) ? plan.badges.filter(b=>typeof b==="string") : [],soldOut:plan.soldOut===true,
        ...(plan.boardPlan ? {boardPlan:short(plan.boardPlan,60)} : {}),
      })),
    },
  };
}
