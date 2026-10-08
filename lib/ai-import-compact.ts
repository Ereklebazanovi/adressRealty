/** A page owns its source and layout dictionary once. Repeating them for each
 * apartment exhausted output before the last row, especially with thinking.
 * Expand at the boundary, then use the unchanged strict apartment parser.
 */
export function expandCompactPage(value: unknown): unknown[] {
  if (!value || typeof value !== "object") throw new Error("გვერდის ბინები სრულად ვერ წავიკითხეთ.");
  const p = value as { source?: unknown; layouts?: unknown; rows?: unknown; totalRows?: unknown };
  if (!Array.isArray(p.rows) || p.rows.length > 1500 || !Number.isInteger(p.totalRows) || Number(p.totalRows)<0 || !Array.isArray(p.layouts) || p.layouts.length > 60 || !p.layouts.every(v=>typeof v==="string" && v.length>0 && v.length<=60)) throw new Error("გვერდის ბინები სრულად ვერ წავიკითხეთ.");
  const layouts = p.layouts;
  return p.rows.map(row => {
    if (!Array.isArray(row) || row.length < 6 || row.length > 9 || !Number.isInteger(row[3]) || !layouts[row[3]]) throw new Error("გვერდის ბინები სრულად ვერ წავიკითხეთ.");
    const code = row[6] ?? "", prices = row[8] ?? [];
    if (!["", "a", "r", "s", "u"].includes(code) || !Array.isArray(prices) || prices.some(p=>!Array.isArray(p) || p.length!==2)) throw new Error("გვერდის ბინები სრულად ვერ წავიკითხეთ.");
    return { block: row[0], floor: row[1], number: row[2], plan: layouts[row[3]], areaSqm: row[4], priceUsd: row[5], status: code === "r" ? "reserved" : code === "s" ? "sold" : code === "u" ? "unavailable" : "available", views: row[7] ?? [], blankStatus: code === "", priceOptions: prices.map(p=>({label:p[0],priceUsd:p[1]})), source:p.source };
  });
}

export const COMPACT_PAGE_INSTRUCTIONS = `For PDF and image apartment tables, emit kind "page", NOT individual "unit" records. Its data is JSON {source,layouts,totalRows,rows}. source is shared once for the original page. layouts is a dictionary of Georgian layout names, usually derived from the stated bedroom count. Each apartment row is a short array [block,floor,number,layoutIndex,totalAreaSqm,totalPriceUsd,status?,views?,priceOptions?]. Keep number a STRING exactly as printed, including N prefixes and leading zeros. layoutIndex is a zero-based index in layouts. block includes an explicitly printed block and entrance/building, joined with a hyphen. Status is "a" only for explicitly available, "r" reserved, "s" sold, "u" unavailable (explicit not available, NOT AVAILABLE, ხელმისაწვდომი არ არის, მიუწვდომელი, недоступно), or "" when unstated. Omitted status means unstated, NOT proof of availability. Colour alone never sets status. Optional trailing values can be omitted; views default to [], priceOptions default to []. Competing priceOptions are short [originalHeading,priceUsd] pairs. Missing full USD price is -1. Use the FULL area including balcony, not the internal area, and the FULL apartment price, not the per-square-metre price. totalRows must equal the number of actual apartment rows visible on this page and rows MUST contain ALL of them, including rows without prices and coloured rows. Do not fill gaps in apartment numbering. Emit one page record for each original page with apartments. Never stop early, sample, summarise, use ellipses or emit only the first apartments. Workbooks still use mapping records, never page records. Facts, drawings, questions and missing material retain their existing records. No need to repeat table values as facts or narrative.`;
