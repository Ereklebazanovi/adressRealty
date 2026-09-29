import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildWorkbook, type Cell } from "@/lib/xlsx";
import { readXlsxWorkbook, type WorkbookSheet } from "@/lib/xlsx-read";
import { availabilityRows, type AvailabilityUnit } from "@/lib/availability";
import { availabilityWorkbook } from "@/components/admin/availability-template";
import { answerPrice, bedroomColumnsOf, groupIssues, initialChoices, openQuestions, proposeWorkbook, reviewBoard, completeBoard, validateProposedBoard } from "@/lib/availability-import";

// Synthetic data reproduces the delivery's structure, not its client records:
// reordered sheets, two prices, duplicate Balcony, unnamed RESERV, hidden scope.
const headers: Cell[]=["Block","BIULDING","# AP","Floor","Living","Balcony","TOTAL AREA","Balcony","20% Down Payment total price","Full payment total price","View",null];
const rows: Cell[][]=[headers,["X","Q","A101",1,35,5,40,1,80000,76000,"Sea, orbital view",null],["X","Q","A102",1,26,4,30,0,60000,null,"Mountain view","RESERV"]];
const sheet=(name:string,data=rows,hidden=false):WorkbookSheet=>({name,rows:data,hidden,dates:new Set(),colouredRows:new Set([1])});
function configured(sheets:WorkbookSheet[]) {
  return initialChoices(sheets).map(choice=>({...choice,columns:{...choice.columns,price:8,bedrooms:7},grouping:"bedrooms" as const,blankStatus:"available" as const}));
}

describe("developer workbook proposals",()=> {
  it("reads every sheet in order and preserves the first-sheet reader contract",async()=> {
    const sheets=await readXlsxWorkbook(buildWorkbook([{name:"One",rows},{name:"Two",rows:[["Floor","# AP","TOTAL AREA","BEDROOM","TOTAL PRICE"],[2,"B201",55,2,90000]]}]));
    assert.deepEqual(sheets.map(s=>s.name),["One","Two"]);
    assert.equal(sheets[1].rows[1][1],"B201");
  });
  it("requires a choice for ambiguous prices and unknown layout; blank status starts as available",()=> {
    const sheets=[sheet("First")], choices=initialChoices(sheets);
    assert.equal(choices[0].columns.price,undefined);
    assert.equal(choices[0].grouping,"");
    assert.equal(choices[0].blankStatus,"available");
    assert.ok(proposeWorkbook(sheets,choices).issues.length>0);
  });
  it("matches a real-shaped file after explicit choices and never interprets colours",()=> {
    const sheets=[sheet("First"),sheet("Other project",rows,true)];
    const result=proposeWorkbook(sheets,configured(sheets));
    assert.deepEqual(result.issues,[]);
    assert.equal(result.units.length,2);
    assert.equal(result.units[0].block,"X-Q");
    assert.equal(result.units[0].plan,"1 საძინებელი");
    assert.equal(result.units[0].status,"available");
    assert.equal(result.units[1].status,"reserved");
    assert.deepEqual(result.units[0].views,["sea"]);
    assert.ok(result.warnings.some(w=>w.field==="status"));
  });
  it("lets a broker map unknown headings without renaming the workbook",()=> {
    const sheets=[sheet("Unknown",[["aa","bb","cc","dd","ee"],[1,"7-02",41.5,95000,"free"]])];
    const [choice]=initialChoices(sheets);
    choice.columns={floor:0,number:1,area:2,price:3,status:4};choice.grouping="single";
    const result=proposeWorkbook(sheets,[choice]);
    assert.equal(result.issues.length,0);
    assert.equal(result.units[0].number,"7-02");
  });
  it("detects duplicate identities across sheets and keeps source row numbers",()=> {
    const sheets=[sheet("First"),sheet("Second")];
    const result=proposeWorkbook(sheets,configured(sheets));
    assert.equal(result.issues.length,2);
    assert.equal(result.issues[0].sheet,"Second");
    assert.equal(result.issues[0].row,2);
  });
  it("does not import our template's example or instruction sheets",async()=> {
    const board:AvailabilityUnit[]=[{block:"X",number:"7-02",floor:7,plan:"Studio",areaSqm:35,priceUsd:50000,status:"available",views:[]}];
    const sheets=await readXlsxWorkbook(availabilityWorkbook(board,["Studio"]));
    const choices=initialChoices(sheets);
    assert.deepEqual(choices.map(c=>c.enabled),[true,false,false]);
    assert.deepEqual(proposeWorkbook(sheets,choices).units,board);
    assert.deepEqual(proposeWorkbook(sheets,choices).issues,[]);
  });
  it("blocks date traps, unknown statuses, unsupported currency and formula errors",()=> {
    const sources=[sheet("Dates"),sheet("Statuses"),sheet("Currency"),sheet("Formula")];
    sources.forEach(s=>s.rows=s.rows.map(r=>[...r]));
    sources[0].dates.add("1:2");
    sources[1].rows[1][11]="MAYBE";
    sources[2].rows[0][8]="Price EUR";
    sources[3].rows[1][8]="#REF!";
    const choices=configured(sources);choices[1].columns.status=11;
    for(let i=0;i<sources.length;i++) assert.ok(proposeWorkbook([sources[i]],[choices[i]]).issues.length>0);
  });
  it("does not silently skip a broken row; exclusions must be explicit",()=> {
    const source=sheet("Summary",[...rows,["Total",null,null,null,null,null,70]]);
    const choices=configured([source]);
    assert.ok(proposeWorkbook([source],choices).issues.length>0);
    choices[0].excludedRows=[3];
    assert.equal(proposeWorkbook([source],choices).issues.length,0);
  });
  it("rejects two fields mapped to the same source column",()=> {
    const sources=[sheet("Collision")],choices=configured(sources);
    choices[0].columns.area=2;
    assert.ok(proposeWorkbook(sources,choices).issues.some(i=>i.field==="columns"));
  });
  it("reads decimal and thousands separators without turning a price into a different order of magnitude",()=> {
    for(const [price,wanted] of [["$1.250,50",1251],["$1,250.50",1251],["125 000",125000]] as const) {
      const s=sheet("Prices",[headers,[...rows[1]]]);s.rows[1][8]=price;
      const result=proposeWorkbook([s],configured([s]));
      assert.deepEqual(result.issues,[]);assert.equal(result.units[0].priceUsd,wanted);
    }
    const bad=sheet("Broken",[headers,[...rows[1]]]);bad.rows[1][8]="1,2,3";
    assert.ok(proposeWorkbook([bad],configured([bad])).issues.length>0);
  });
});

describe("bulk review and persistence validation",()=> {
  const base:AvailabilityUnit={block:"A",number:"101",floor:1,plan:"Studio",areaSqm:30,priceUsd:60000,status:"available",views:[]};
  it("reports changes and preserves omitted units until an explicit sold decision",()=> {
    const old=[base,{...base,number:"102"}];
    const next=[{...base,priceUsd:65000,status:"reserved" as const},{...base,number:"103"}];
    const diff=reviewBoard(old,next);
    assert.equal(diff.added.length,1);assert.equal(diff.missing.length,1);assert.equal(diff.changed.length,1);
    assert.equal(completeBoard(old,next,"keep")[2].status,"available");
    assert.equal(completeBoard(old,next,"sold")[2].status,"sold");
    assert.equal(completeBoard(old,next,"sold").length,3);
  });
  it("does not mistake Firestore map ordering for a change",()=> {
    const reordered=Object.fromEntries(Object.entries(base).reverse()) as AvailabilityUnit;
    assert.equal(reviewBoard([reordered],[base]).changed.length,0);
    assert.ok(validateProposedBoard([reordered]));
  });
  it("refuses invalid or duplicate rows at the final save boundary",()=> {
    assert.equal(validateProposedBoard([base,base]),false);
    assert.equal(validateProposedBoard([{...base,areaSqm:Infinity}]),false);
    assert.equal(validateProposedBoard([{...base,priceUsd:-4}]),false);
    assert.equal(validateProposedBoard([]),false);
    assert.equal(availabilityRows([base]).length,2);
  });
});

/*
 * The review asks questions instead of listing errors (2026-09-29): the first
 * real workbook gave 223 row errors that were three decisions repeated.
 */
describe("open questions",()=> {
  it("asks the price question once for sheets with the same two prices",()=> {
    const sheets=[sheet("DA"),sheet("DB")];
    const questions=openQuestions(sheets,initialChoices(sheets));
    const price=questions.filter(q=>q.kind==="price");
    assert.equal(price.length,1);
    assert.deepEqual(price[0].kind==="price" && price[0].sheets,[0,1]);
  });
  it("offers the mislabelled bedroom column by its values",()=> {
    const sheets=[sheet("DB")];
    const [choice]=initialChoices(sheets);
    const offered=bedroomColumnsOf(sheets[0],choice).map(o=>o.column);
    assert.ok(offered.includes(7), "the second Balcony column holds 1 and 0");
    // Only small whole numbers are offered; area columns such as TOTAL AREA are not.
    assert.ok(!offered.includes(6));
  });
  it("leaves no question once they are answered, and the rows then read",()=> {
    const sheets=[sheet("DA"),sheet("DB")];
    let choices=initialChoices(sheets);
    for (const q of openQuestions(sheets,choices)) {
      if (q.kind==="price") choices=answerPrice(sheets,choices,q,"20% Down Payment total price");
      if (q.kind==="grouping") choices=choices.map((c,i)=>i===q.sheet ? {...c,grouping:"bedrooms" as const,columns:{...c.columns,bedrooms:q.bedrooms[0].column}} : c);
    }
    assert.deepEqual(openQuestions(sheets,choices),[]);
    // Same apartments on both sheets: the only errors left are the duplicates.
    const result=proposeWorkbook(sheets,choices);
    assert.equal(result.units.length,2);
    assert.ok(result.issues.every(issue=>issue.field==="number"));
    assert.equal(result.units[0].priceUsd,80000);
  });
  it("counts identical errors once",()=> {
    const groups=groupIssues([
      {sheet:"A",row:2,field:"status",message:"empty"},{sheet:"A",row:3,field:"status",message:"empty"},{sheet:"B",row:2,field:"price",message:"bad"},
    ]);
    assert.deepEqual(groups.map(g=>[g.message,g.issues.length]),[["empty",2],["bad",1]]);
  });
});
