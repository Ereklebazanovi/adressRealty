import test from "node:test";
import assert from "node:assert/strict";
import { createProjectDraft, setUnits, setProjectFacts, addPhotos, askOffice, draftSummary, startEdit, draftToPublishable } from "../lib/project-draft";
import { dispatchDraftTool, PROJECT_DRAFT_TOOLS } from "../lib/project-draft-tools";
import { ALL_PLAN_BADGES, parseLocalized, toProject } from "../lib/projects";
import { projectFromImportedBoard } from "../lib/project-onboarding";
import { plansOf, type AvailabilityUnit } from "../lib/availability";
import { replyWithQuestions } from "../lib/assistant-copy";
import { reviewOf } from "../lib/assistant-review";
import { pdfNeedsSight, pdfTextEvidence } from "../lib/assistant-pdf";
import { prepareDroppedFile } from "../lib/assistant-client";
import { PDFDocument } from "pdf-lib";
import { ASSISTANT_SYSTEM, OFFICE_RULES, officeReply } from "../lib/assistant/prompt";

// Free deterministic proposals, plus actual local PDF preparation. No provider
// or upload surface is available in these checks.
const draft = () => createProjectDraft({id:"new",ownerUid:"broker",slug:"cinema-city",now:"2026-10-07T10:00:00Z"});
const rows: AvailabilityUnit[] = [
  {block:"",number:"01",floor:1,areaSqm:50,priceUsd:100000,plan:"Studio",status:"available",views:[]},
  {block:"",number:"02",floor:1,areaSqm:60,priceUsd:60000,plan:"One bedroom",status:"sold",views:[]},
  {block:"",number:"03",floor:2,areaSqm:80,priceUsd:120000,plan:"Two bedrooms",status:"available",views:[]},
];
const image = "https://res.cloudinary.com/test/image/upload/v1/main.jpg";
test("parking and badges use the existing parsers and twelve strict tools", async () => {
  let value = setUnits(draft(), {mode:"replace",units:rows}).draft;
  const parked = await dispatchDraftTool(value,{name:"set_project_facts",input:{parking:{spaces:100,areaSqm:18.5,priceUsd:22000}}});
  assert.equal(parked.result.ok,true); value=parked.draft;
  assert.deepEqual(draftSummary(value).facts.parking,{spaces:100,areaSqm:18.5,priceUsd:22000});
  for(const parking of [{spaces:-1,areaSqm:18,priceUsd:22}, {spaces:2,areaSqm:18.511,priceUsd:22}, {spaces:2,areaSqm:18,priceUsd:22,remaining:1}]) {
    const rejected=await dispatchDraftTool(value,{name:"set_project_facts",input:{parking}}); assert.equal(rejected.result.ok,false); assert.deepEqual(rejected.draft,value);
  }
  const plan={boardPlan:"Studio",name:parseLocalized({ka:"სტუდიო",en:"Studio",ru:"Студия",tr:"Stüdyo",az:"Studiya"}),planImage:image,badges:[ALL_PLAN_BADGES[0]]};
  const named=await dispatchDraftTool(value,{name:"set_plan_names",input:{plans:[plan]}}); assert.equal(named.result.ok,true);
  assert.deepEqual(named.draft.project.plans[0].badges,plan.badges);
  const {badges,...withoutBadges}=plan;
  const renamed=await dispatchDraftTool(named.draft,{name:"set_plan_names",input:{plans:[withoutBadges]}}); assert.deepEqual(renamed.draft.project.plans[0].badges,badges);
  assert.equal((await dispatchDraftTool(value,{name:"set_plan_names",input:{plans:[{...plan,badges:["invented"]}]}})).result.ok,false);
  assert.equal(PROJECT_DRAFT_TOOLS.length,12);
  assert.equal((await dispatchDraftTool(value,{name:"set_project_facts",input:{parking:null}})).draft.project.parking,null);
});
test("initial market suggestion matches the guide and preserves explicit rates including zero", () => {
  const value=setUnits(draft(),{mode:"replace",units:rows}).draft;
  assert.equal(value.project.pricePerSqmUsd,projectFromImportedBoard(draft().project,rows).pricePerSqmUsd);
  assert.equal(value.project.pricePerSqmUsd,1500); assert.equal(value.project.floors,0);
  const first=setUnits(draft(),{mode:"merge",units:[rows[0]]}).draft;
  assert.equal(first.project.pricePerSqmUsd,2000);
  assert.equal(setUnits(first,{mode:"merge",units:[rows[2]]}).draft.project.pricePerSqmUsd,1500);
  for(const rate of [0,2800]) { const explicit=setProjectFacts(draft(),{pricePerSqmUsd:rate}).draft; assert.equal(setUnits(explicit,{mode:"replace",units:rows}).draft.project.pricePerSqmUsd,rate); }
  assert.equal(setUnits(draft(),{mode:"replace",units:rows.map(u=>({...u,status:"sold"}))}).draft.project.pricePerSqmUsd,0);
  const original=draft().project;
  const opened=startEdit(draft(),{project:original,units:rows,fileName:"prices.pdf",projectUpdateTime:"2026-10-07T10:00:00Z",boardUpdateTime:"2026-10-07T10:00:00Z"});
  assert.equal(opened.result.ok,true); assert.equal(opened.draft.project.pricePerSqmUsd,1500);
  assert.equal(opened.draft.base!.project.pricePerSqmUsd,0); assert.deepEqual(opened.draft.project.motion,original.motion); assert.equal(original.pricePerSqmUsd,0);
});
test("main photo appears once in the proposal and legacy public gallery", () => {
  const second=image.replace("main","other");
  const value=addPhotos(draft(),{photos:[{src:image,kind:"exterior"},{src:second,kind:"exterior"}],main:image}).draft;
  assert.deepEqual(value.project.gallery.map(p=>p.src),[second]);
  assert.equal(addPhotos(value,{photos:[{src:image,kind:"exterior"}]}).draft.project.gallery.length,1);
  assert.equal(addPhotos(value,{photos:[],main:second}).draft.project.gallery.length,0);
  const legacy={...value.project,gallery:[{src:image,kind:"exterior" as const},{src:second,kind:"exterior" as const}]};
  assert.deepEqual(toProject(legacy).gallery.map(p=>p.src),[second]);
});
test("numbered repeated reply questions and repeated publication blockers display once", () => {
  const question="რომელ კვარტალში დასრულდება პროექტი?";
  const reply=replyWithQuestions(`${question}\n\n1. ${question}\n2. ${question}`, [question,question]);
  assert.equal(reply,question); assert.equal(officeReply(`${question}\n${question}`),question);
  const value=askOffice(draft(),{id:"first",question}).draft;
  const repeated=askOffice(value,{id:"second",question:`1. ${question}`}); assert.equal(repeated.result.ok,false); assert.equal(repeated.draft.questions.length,1);
  // Open questions are listed in the preview, not repeated as blockers.
  const review=reviewOf({...value,questions:[...value.questions,{id:"old-duplicate",question,answer:null}]}); assert.equal(review.blockers.filter(q=>q===question).length,0);
});
test("board chips follow card order regardless of apartment row order, unknown groups use area", () => {
  const plans=[{name:parseLocalized({ka:"Studio"}),boardPlan:"Studio"},{name:parseLocalized({ka:"One bedroom"}),boardPlan:"One bedroom"},{name:parseLocalized({ka:"Two bedrooms"}),boardPlan:"Two bedrooms"}];
  assert.deepEqual(plansOf([...rows].reverse(),plans),["Studio","One bedroom","Two bedrooms"]);
  assert.deepEqual(plansOf([...rows].reverse()),["Studio","One bedroom","Two bedrooms"]);
});
test("text-only PDF evidence keeps coordinates; photos, scans and dense paths retain sight", () => {
  const items=[{str:"Readable complete developer terms. ".repeat(5),transform:[1,0,0,1,20,90],width:70,height:12}];
  const codes={paintImageXObject:1,constructPath:2,shadingFill:3};
  assert.equal(pdfNeedsSight(items,[],codes),false);
  assert.equal(pdfNeedsSight(items,[1],codes),true); assert.equal(pdfNeedsSight(items,Array(81).fill(2),codes),true); assert.equal(pdfNeedsSight([],[1],codes),true);
  const evidence=JSON.parse(pdfTextEvidence(items,200,300)); assert.equal(evidence.coordinateOrigin,"bottom-left"); assert.equal(evidence.items[0].x,20); assert.equal(evidence.items[0].y,90);
});
test("assistant local PDF preparation actually stages text without losing page identity", async () => {
  const pdf=await PDFDocument.create(); const page=pdf.addPage(); const font=await pdf.embedFont("Helvetica");
  page.drawText("Developer payment conditions are supplied as prose. The total apartment area includes its balcony.",{font,size:12,x:20,y:700});
  const file=new File([new Uint8Array(await pdf.save()).buffer],"terms.pdf",{type:"application/pdf"});
  const parts=await prepareDroppedFile(file,()=>{}); assert.equal(parts.length,1); assert.equal(parts[0].part.kind,"text"); assert.equal(parts[0].part.page,1); assert.equal(parts[0].part.rows,0);
  assert.match(parts[0].part.data,/balcony/);
});
test("frozen office policy covers the five defaults while preserving real contradictions", () => {
  assert.equal(OFFICE_RULES.length,6);
  for(const rule of OFFICE_RULES) assert.ok(ASSISTANT_SYSTEM.includes(rule));
  assert.match(ASSISTANT_SYSTEM,/Use unavailable for not available/); assert.match(ASSISTANT_SYSTEM,/turnkey date/); assert.match(ASSISTANT_SYSTEM,/ambiguous apartment total price or a missing floor/);
});

test("the assistant is told what validation enforces: a new project needs its apartment board", () => {
  // The prompt used to offer a market rate instead of a board, while a new
  // proposal without one can never publish: a brochure-only project was
  // prepared in full and then refused (Codex review, 2026-12-19).
  assert.doesNotMatch(ASSISTANT_SYSTEM, /the apartment board \(or a market rate\)/);
  assert.match(ASSISTANT_SYSTEM, /a new project cannot be published without one/);
  assert.match(ASSISTANT_SYSTEM, /sources hold no apartment list/);
  const draft = createProjectDraft({ id: "brochure", ownerUid: "broker", slug: "brochure-only", now: "2026-12-19T10:00:00Z" });
  draft.project.pricePerSqmUsd = 1500;
  assert.ok(draftToPublishable(draft).problems.includes("A complete, validated apartment board is required."));
  // The preview asks for the board alone, not for a rate that changes nothing.
  const facts = reviewOf(draft).missing, labels = facts.map(m => m.label);
  assert.ok(labels.includes("ბინების სია"));
  assert.ok(!labels.includes("ფასი") && !labels.includes("გეგმარებების სახელები"), labels.join(", "));
  assert.match(facts.find(m => m.label === "ბინების სია")!.hint, /Excel/);
});
