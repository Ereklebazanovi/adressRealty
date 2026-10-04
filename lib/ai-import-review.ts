import { openQuestions, proposeWorkbook, unitIdentity, type ProposedBoard, type SheetChoice } from "./availability-import";
import { sameUnit, type AvailabilityUnit } from "./availability";
import type { PreparedPackage } from "./ai-import-prepare";
import type { AiExtraction } from "./ai-import";

/** Mappings propose meaning; original cells remain the source of every figure. */
export function packageReviewInput(p: PreparedPackage, extraction: AiExtraction, basis: readonly AvailabilityUnit[]) {
  const workbooks = p.workbooks.filter(w => p.files.some(f => f.id === w.fileId && f.enabled));
  const sheets = workbooks.flatMap(w => w.sheets.map(s => ({ ...s, name: `${w.name} / ${s.name}` })));
  const groups = workbooks.map(w => w.sheets.length);
  const choices = workbooks.flatMap(w => w.choices.map((choice, i) => {
    const sheet = w.sheets[i], mapping = extraction.mappings.find(m => m.fileId === w.fileId && m.sheet === sheet.name);
    if (!mapping || !choice.enabled) return choice;
    const columns = { ...choice.columns };
    const priceQuestion=extraction.units.length===0 && extraction.questions.some(q=>q.field==="priceUsd");
    const planQuestion=extraction.units.length===0 && extraction.questions.some(q=>q.field==="plan");
    if(priceQuestion) delete columns.price;
    if(planQuestion) { delete columns.plan; delete columns.bedrooms; }
    for (const mapped of mapping.columns) {
      if (mapped.field === "price" && (priceQuestion || openQuestions([sheet], [choice]).some(q => q.kind === "price"))) continue;
      if (planQuestion && ["plan", "bedrooms"].includes(mapped.field)) continue;
      if (mapped.column >= Math.max(0, ...sheet.rows.map(r => r.length))) continue;
      // The ordinary reader already finds explicit status words in unnamed
      // notes. Treating the whole column as status instead made offer prose
      // invalid and blocked apartments. Named status columns stay strict;
      // notes neither become statuses nor hide the actual reserved markers.
      if (mapped.field === "status" && !String(sheet.rows[mapping.headerRow]?.[mapped.column] ?? "").trim()) continue;
      columns[mapped.field as keyof SheetChoice["columns"]] = mapped.column;
    }
    return { ...choice, columns, headerRow: mapping.headerRow < sheet.rows.length ? mapping.headerRow : choice.headerRow,
      grouping: planQuestion ? "" : choice.grouping || mapping.grouping, defaultBlock: mapping.defaultBlock || choice.defaultBlock,
      // A reader cannot discard apartment rows behind the office's back.
      excludedRows: choice.excludedRows };
  }));
  return { name: p.files.filter(f => f.enabled).map(f => f.name).join(", ").slice(0, 200), sheets, choices, basis: [...basis], groups };
}

export type SourceConflict = { id: string; files: string[] };
/** Repeated evidence is harmless; contradictory evidence requires one choice per file pair. */
export function mergeSourceBoards(boards: ProposedBoard[], winners: Record<string,string>) {
  const merged: ProposedBoard = {units:[],sources:[],issues:boards.flatMap(b=>b.issues),warnings:boards.flatMap(b=>b.warnings)};
  const rows = new Map<string,{unit:AvailabilityUnit;source:ProposedBoard["sources"][number]}[]>();
  for(const b of boards) b.units.forEach((unit,i)=>{const id=unitIdentity(unit);rows.set(id,[...(rows.get(id)??[]),{unit,source:b.sources[i]}]);});
  const conflicts = new Map<string,SourceConflict>();
  for(const candidates of rows.values()) {
    let chosen=candidates[0];
    if(candidates.some(c=>!sameUnit(c.unit,chosen.unit))) {
      const file=(c:typeof chosen)=>c.source.sheet.split(" / ")[0];
      const files=[...new Set(candidates.map(file))].sort(),id=files.join("|");
      if(files.length<2) merged.issues.push({sheet:chosen.source.sheet,row:chosen.source.row,field:"number",message:"ერთ ფაილში ერთი ბინის მონაცემები ერთმანეთს ეწინააღმდეგება."});
      else {conflicts.set(id,{id,files});chosen=candidates.find(c=>file(c)===winners[id])??chosen;}
    }
    merged.units.push(chosen.unit);merged.sources.push(chosen.source);
  }
  return {board:merged,conflicts:[...conflicts.values()].filter(c=>!c.files.includes(winners[c.id]))};
}
export function proposeWorkbookGroups(sheets: Parameters<typeof proposeWorkbook>[0],choices: SheetChoice[],groups?: number[]) {
  if(!groups?.length) return sheets.length ? [proposeWorkbook(sheets,choices)] : [];
  let start=0;
  return groups.map(length=>{const result=proposeWorkbook(sheets.slice(start,start+length),choices.slice(start,start+length));start+=length;return result;});
}
