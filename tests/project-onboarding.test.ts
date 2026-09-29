import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blankProjectDoc, parseLocalized, parseProjectDoc, toProject } from "@/lib/projects";
import { newProjectProblems, parseLocalProjectDraft, projectFromImportedBoard } from "@/lib/project-onboarding";
import { availabilityRows, parseAvailabilitySheet, type AvailabilityUnit } from "@/lib/availability";
import { projectWithBoard } from "@/lib/project-board";

const units:AvailabilityUnit[]=[
  {block:"Q-A",number:"7-02",floor:7,plan:"სტუდიო",areaSqm:32.5,priceUsd:65000,status:"available",views:[]},
  {block:"Q-A",number:"7-03",floor:7,plan:"სტუდიო",areaSqm:31,priceUsd:62000,status:"reserved",views:[]},
];
function finished() {
  return projectFromImportedBoard({...blankProjectDoc(),slug:"new-project",name:"New Project",developer:"Developer",image:"https://images.unsplash.com/photo-test",location:parseLocalized({ka:"საქართველო"}),district:parseLocalized({ka:"უბანი"}),about:parseLocalized({ka:"აღწერა"}),highlight:parseLocalized({ka:"მოკლე აღწერა"}),imageAlt:parseLocalized({ka:"პროექტის ხედი"}),amenities:["parking"],handover:{year:2028,quarter:2}},units);
}
describe("new project publication preparation",()=> {
  it("generates plans, floors and an editable rate without manual arithmetic",()=> {
    const project=finished();
    assert.equal(project.floors,7);assert.equal(project.pricePerSqmUsd,2000);
    assert.equal(project.plans.length,1);assert.equal(project.plans[0].areaSqm,32.5);
    assert.equal(project.plans[0].priceFromUsd,65000);
    assert.equal(newProjectProblems(project,units,false,"2028").length,0);
  });
  it("round-trips accepted rows and plans through the actual stored parsers",()=> {
    const project=finished();
    const parsed=parseProjectDoc(project.slug,project);
    const rows=parseAvailabilitySheet(availabilityRows(units));
    assert.deepEqual(rows.units,units);
    const page=toProject(projectWithBoard(parsed,{units:rows.units,updatedAt:null}));
    assert.equal(page.priceUsd,65000);assert.equal(page.minAreaSqm,32.5);
    assert.equal(page.plans[0].id,project.plans[0].id);
  });
  it("blocks a guessed/missing handover and contradictory completion",()=> {
    const doc=finished();
    assert.ok(newProjectProblems(doc,units,false,"").some(p=>p.field==="handover"));
    assert.ok(newProjectProblems({...doc,handover:null},units,false,"").some(p=>p.field==="handover"));
    assert.ok(newProjectProblems({...doc,status:"completed"},units,false,"2028").some(p=>p.field==="handover"));
    assert.equal(newProjectProblems({...doc,status:"completed",handover:null},units,false,"").length,0);
  });
  it("requires accepted stock or an explicit manual path and preserves VIP media validation",()=> {
    assert.ok(newProjectProblems(finished(),[],false,"2028").some(p=>p.field==="board"));
    assert.equal(newProjectProblems(finished(),[],true,"2028").length,0);
    assert.ok(newProjectProblems({...finished(),visibility:"vip"},units,false,"2028").some(p=>p.field==="image"));
  });
  it("restores unfinished raw form numbers without publishing or losing them",()=> {
    const doc=finished();
    const data={version:1,draft:{doc,plans:doc.plans.map(p=>({...p,areaSqm:String(p.areaSqm),priceFromUsd:""})),numbers:{floors:"7",pricePerSqmUsd:"20",handoverYear:"202",order:""},delivered:false},units,fileName:"developer.xlsx",step:3,withoutBoard:false};
    const restored=parseLocalProjectDraft(JSON.parse(JSON.stringify(data)));
    assert.ok(restored);assert.equal(restored.draft.numbers.handoverYear,"202");
    assert.equal(restored.draft.plans[0].priceFromUsd,"");
    assert.equal(restored.units[0].number,"7-02");assert.equal(restored.step,3);
  });
  it("rejects broken local storage and invalid accepted rows",()=> {
    assert.equal(parseLocalProjectDraft(null),null);
    assert.equal(parseLocalProjectDraft({version:2}),null);
    assert.equal(parseLocalProjectDraft({version:1,draft:{doc:finished(),plans:[],numbers:{}},units:[{}]}),null);
    assert.equal(parseLocalProjectDraft({version:1,draft:{doc:finished(),plans:[],numbers:{}},units:[{...units[0],status:"unknown"}]}),null);
  });
});
