import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {addedPackageFiles,appendPackage,packageFileKey,preparePackage,removePackageFile,readPackageWorkbook,freeWorkbook,selectedParts,tableParts,type PreparedPackage} from "../lib/ai-import-prepare";
import {initialChoices,openQuestions,proposeWorkbook} from "../lib/availability-import";
import {emptyExtraction,parseAiExtraction,reconcileExtractions} from "../lib/ai-import";
import {mergeSourceBoards,packageReviewInput} from "../lib/ai-import-review";

test("adding files preserves prepared pages, selections and stable IDs; exact duplicates are ignored",async()=>{
  const {PDFDocument}=await import("pdf-lib");
  const doc=await PDFDocument.create();doc.addPage();doc.addPage();
  const a=new File([new Uint8Array(await doc.save()).buffer],"one.pdf",{lastModified:10});
  const pkg=await preparePackage([a],()=>{});pkg.excludedParts=[pkg.parts[1].id];pkg.files[0].enabled=false;
  const b=new File([readFileSync(new URL("./fixtures/ai-import/russian.csv",import.meta.url))],"two.csv",{lastModified:20});
  const duplicate=new File([await a.arrayBuffer()],a.name,{lastModified:a.lastModified});
  assert.deepEqual(addedPackageFiles(pkg,[duplicate,b,b]),[b]);
  const next=await appendPackage(pkg,[duplicate,b,b],()=>{});assert.ok(next);
  assert.equal(next.files.length,2);assert.strictEqual(next.files[0],pkg.files[0]);assert.strictEqual(next.parts[0],pkg.parts[0]);
  assert.deepEqual(next.excludedParts,pkg.excludedParts);assert.equal(next.files[0].enabled,false);
  assert.notEqual(next.files[0].id,next.files[1].id);assert.deepEqual(selectedParts(next).map(p=>p.name),["two.csv"]);
  assert.strictEqual(await appendPackage(next,[b],()=>{}),next);
  const removed=removePackageFile(next,pkg.files[0].id);
  assert.deepEqual(removed.files.map(f=>f.name),["two.csv"]);assert.equal(removed.parts.length,0);assert.deepEqual(removed.excludedParts,[]);assert.equal(removed.workbooks.length,1);
  assert.equal(removePackageFile(next,next.files[1].id).workbooks.length,0);
});

test("same-name files deduplicate only with equal size AND modification time; failed additions keep the original",async()=>{
  const bytes=readFileSync(new URL("./fixtures/ai-import/russian.csv",import.meta.url));
  const a=new File([bytes],"list.csv",{lastModified:10});
  const changedTime=new File([bytes],"list.csv",{lastModified:20});
  const changedSize=new File([bytes,"\n"],"list.csv",{lastModified:10});
  assert.notEqual(packageFileKey(a),packageFileKey(changedTime));assert.notEqual(packageFileKey(a),packageFileKey(changedSize));
  const pkg=await appendPackage(null,[a,changedTime,changedSize],()=>{});assert.ok(pkg);
  assert.deepEqual(pkg.files.map(f=>f.name),["list.csv","list.csv (2)","list.csv (3)"]);
  assert.equal(new Set(pkg.files.map(f=>f.id)).size,3);
  await assert.rejects(()=>appendPackage(pkg,[new File(["invalid"],"bad.pdf")],()=>{}));
  assert.equal(pkg.files.length,3);
});

test("removing then re-adding a source reuses its paid evidence identity and label",async()=>{
  const bytes=readFileSync(new URL("./fixtures/ai-import/russian.csv",import.meta.url));
  const a=new File([bytes],"list.csv",{lastModified:10}),b=new File([bytes],"list.csv",{lastModified:20});
  const first=(await appendPackage(null,[a,b],()=>{}))!;
  const remembered=Object.fromEntries(first.files.map(f=>[packageFileKey(f.original),{id:f.id,name:f.name}]));
  const emptied=removePackageFile(removePackageFile(first,first.files[0].id),first.files[1].id);
  const restored=(await appendPackage(emptied,[b,a],()=>{},remembered))!;
  assert.equal(restored.files[0].id,first.files[1].id);assert.equal(restored.files[0].name,"list.csv (2)");
  assert.equal(restored.files[1].id,first.files[0].id);assert.equal(restored.files[1].name,"list.csv");
  assert.deepEqual(selectedParts(restored).map(p=>p.id),selectedParts(first).map(p=>p.id).reverse());
});

test("changing a workbook selection changes the paid mapping identity, so stale mappings cannot be reused",()=>{
  const original=new File(["test"],"book.xlsx"),sheets=[{name:"A",hidden:false,rows:[["apartment"],["N1"]],dates:new Set<string>(),colouredRows:new Set<number>()},{name:"B",hidden:false,rows:[["apartment"],["N2"]],dates:new Set<string>(),colouredRows:new Set<number>()}];
  const book={fileId:"f",name:original.name,sheets,choices:initialChoices(sheets).map(c=>({...c,enabled:true}))};
  const all=tableParts(book)[0],onlyA=tableParts({...book,choices:book.choices.map((c,i)=>({...c,enabled:i===0}))})[0];
  assert.notEqual(all.id,onlyA.id);assert.equal(tableParts(book)[0].id,all.id);
});

test("UTF-8 Russian/Turkish CSVs preserve headers and apartment identities",async()=>{
  for(const name of ["russian.csv","turkish-conflict.csv"]){
    const original=new File([readFileSync(new URL(`./fixtures/ai-import/${name}`,import.meta.url))],name);
    const sheets=await readPackageWorkbook(original),choices=initialChoices(sheets);
    assert.equal(openQuestions(sheets,choices).length,0);
    const proposed=proposeWorkbook(sheets,choices);assert.equal(proposed.issues.length,0);assert.equal(proposed.units[0].number,"7-02");
    const p:PreparedPackage={files:[{id:"f",name,original,enabled:true}],workbooks:[{fileId:"f",name,sheets,choices}],parts:[]};
    assert.ok(freeWorkbook(p));assert.match(tableParts(p.workbooks[0])[0].data,/7-02/);
  }
});
test("legacy .xls keeps text numbers and is read without a paid request",async()=>{
  const XLSX=await import("xlsx");
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([["Block","Floor","Apartment No","Layout","Area m2","Price USD","Status"],["A",7,"7-02","Studio",32,64000,"available"]]),"Apartments");
  const bytes=XLSX.write(book,{type:"array",bookType:"xls"});
  const sheets=await readPackageWorkbook(new File([bytes],"legacy.xls"));
  assert.equal(proposeWorkbook(sheets,initialChoices(sheets)).units[0].number,"7-02");
});
test("selected PDF pages and hidden sheets are excluded before token counting",()=>{
  const part={id:"p",fileId:"f",name:"file.pdf",kind:"pdf" as const,mediaType:"application/pdf" as const,data:"YQ==",page:1,rows:2};
  const pkg:PreparedPackage={files:[{id:"f",name:"file.pdf",original:new File([],"file.pdf"),enabled:true}],parts:[part,{...part,id:"p2",page:2}],workbooks:[],excludedParts:["p2"]};
  assert.deepEqual(selectedParts(pkg).map(p=>p.page),[1]);
  pkg.files[0].enabled=false;assert.equal(selectedParts(pkg).length,0);
  const sheet={name:"Hidden",hidden:true,rows:[["Floor"]],dates:new Set<string>(),colouredRows:new Set<number>()};
  assert.equal(tableParts({fileId:"f",name:"book.xlsx",sheets:[sheet],choices:initialChoices([sheet])}).length,0);
});
test("formatted empty rows cost no tokens and surviving cells keep original coordinates",()=>{
  const rows: (string|number|null)[][] = [[], ["Floor", "Apartment No", "Bedrooms", "Area m2", "Price USD"], [2, "002", 0, 32, 64000], [null, "  "], [3, "003", 1, 45, "#FORMULA_NO_RESULT"], ...Array.from({length:1000},()=>[null,null,null])];
  const sheet={name:"Apartments",hidden:false,rows,dates:new Set(["4:0"]),colouredRows:new Set([4])};
  const parts=tableParts({fileId:"f",name:"formatted.xlsx",sheets:[sheet],choices:initialChoices([sheet])});
  assert.equal(parts.length,1);
  const sent=JSON.parse(parts[0].data).sheets[0].rows;
  assert.deepEqual(sent.map((r:{row:number})=>r.row),[2,3,5]);
  assert.equal(sent[1].cells[2],0);
  assert.equal(sent[1].cells[1],"002");
  assert.equal(sent[2].cells[4],"#FORMULA_NO_RESULT");
  assert.deepEqual(sent[2].dates,["4:0"]);
  assert.equal(sent[2].coloured,true);
  assert.ok(parts[0].data.length<1000);
});
test("AI cannot bypass a workbook price question, or exclude original apartment rows",async()=>{
  const original=new File([readFileSync(new URL("./fixtures/ai-import/russian.csv",import.meta.url))],"russian.csv"),sheets=await readPackageWorkbook(original);
  const pkg:PreparedPackage={files:[{id:"f",name:original.name,original,enabled:true}],parts:[],workbooks:[{fileId:"f",name:original.name,sheets,choices:initialChoices(sheets)}]};
  const e=emptyExtraction();e.mappings.push({fileId:"f",sheet:sheets[0].name,headerRow:0,columns:[{field:"price",column:5}],grouping:"layout",defaultBlock:"A",excludedRows:[1]});
  e.questions.push({id:"price",prompt:"choose",options:[{label:"One",value:"1"},{label:"Two",value:"2"}],field:"priceUsd",identities:[]});
  const input=packageReviewInput(pkg,e,[]);assert.equal(input.choices[0].columns.price,undefined);assert.deepEqual(input.choices[0].excludedRows,[]);
  assert.ok(openQuestions(input.sheets,input.choices).some(q=>q.kind==="column"&&q.field==="price"));
  e.questions.push({id:"bedrooms",prompt:"which bedrooms column",field:"plan",identities:[],options:[{label:"One",value:"1"},{label:"Two",value:"2"}]});
  e.mappings[0].columns.push({field:"bedrooms",column:3});e.mappings[0].grouping="bedrooms";
  const undecided=packageReviewInput(pkg,e,[]);
  assert.equal(undecided.choices[0].grouping,"");assert.equal(undecided.choices[0].columns.bedrooms,undefined);
  assert.ok(openQuestions(undecided.sheets,undecided.choices).some(q=>q.kind==="grouping"));
});
test("contradictory source boards ask once and equal repeated evidence is deduplicated",()=>{
  const unit={block:"A",floor:1,number:"001",plan:"Studio",areaSqm:32,priceUsd:64000,views:[],status:"available" as const};
  const board=(file:string,price:number)=>({units:[{...unit,priceUsd:price}],sources:[{sheet:`${file} / Apartments`,row:2}],issues:[],warnings:[]});
  assert.equal(mergeSourceBoards([board("one.csv",64000),board("two.csv",64000)],{}).board.units.length,1);
  const unresolved=mergeSourceBoards([board("one.csv",64000),board("two.csv",67000)],{});assert.equal(unresolved.conflicts.length,1);
  const q=unresolved.conflicts[0];const resolved=mergeSourceBoards([board("one.csv",64000),board("two.csv",67000)],{[q.id]:"two.csv"});assert.equal(resolved.conflicts.length,0);assert.equal(resolved.board.units[0].priceUsd,67000);
});
test("an AI status mapping cannot turn unnamed offer notes into invalid apartments",()=>{
  const original=new File([],"mixed-notes.xlsx");
  const sheet={name:"Apartments",hidden:false,rows:[["Block","Floor","Apartment No","Bedrooms","Area m2","Price USD",null],["A",1,"001",0,32,64000,"Special offer for full payment"],["A",1,"002",1,45,90000,"RESERV"]],dates:new Set<string>(),colouredRows:new Set<number>()};
  const pkg:PreparedPackage={files:[{id:"f",name:original.name,original,enabled:true}],parts:[],workbooks:[{fileId:"f",name:original.name,sheets:[sheet],choices:initialChoices([sheet])}]};
  const e=emptyExtraction();e.mappings.push({fileId:"f",sheet:sheet.name,headerRow:0,columns:[{field:"status",column:6}],grouping:"bedrooms",defaultBlock:"",excludedRows:[]});
  const input=packageReviewInput(pkg,e,[]),board=proposeWorkbook(input.sheets,input.choices);
  assert.equal(board.issues.length,0);assert.equal(board.units.length,2);
  assert.deepEqual(board.units.map(u=>u.status),["available","reserved"]);
  sheet.rows[0][6]="Status";
  const named=packageReviewInput({...pkg,workbooks:[{...pkg.workbooks[0],choices:initialChoices([sheet])}]},e,[]);
  assert.ok(proposeWorkbook(named.sheets,named.choices).issues.some(i=>i.field==="status"));
});
test("reconciliation cannot add guessed apartment numbers to original drawings",()=>{
  const e=emptyExtraction();e.drawings.push({fileId:"f",page:1,areaSqm:32,block:"",printedNumbers:[],evidence:"32 m2",source:{file:"32.png",page:1,sheet:"",row:0}});
  const final=emptyExtraction();final.drawings.push({...e.drawings[0],printedNumbers:["109"],evidence:"Apartment 109"});
  assert.deepEqual(reconcileExtractions([e],final).drawings[0].printedNumbers,[]);
  const envelope={records:[{kind:"fact",data:JSON.stringify({field:"floors",value:"-5",source:e.drawings[0].source})},{kind:"unit",data:"broken"}]};
  const parsed=parseAiExtraction(envelope,[{id:"f",name:"32.png"}]);assert.equal(parsed.facts.length,0);assert.equal(parsed.issues.length,2);
});
