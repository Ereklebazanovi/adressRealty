"use client";

import { Check, MoreHorizontal, Plus, Trash2 } from "lucide-react";

import type { OfficeConversationRow } from "@/lib/assistant-transcript";
import { money } from "@/lib/assistant-review";
export type ConversationRow = OfficeConversationRow;
/** The list is the office's history, not another project selector. Deletion
 * lives only in each row menu so a stray click cannot kill the current chat. */
export function AssistantConversations({ rows, activeId, ownerUid, busy, onNew, onOpen, onDelete }: {
  rows: ConversationRow[]; activeId?: string; ownerUid?: string; busy: boolean;
  onNew(): void; onOpen(id: string): void; onDelete(row: ConversationRow): void;
}) {
  return <nav aria-label="საუბრები" className="flex h-full flex-col p-3">
    <button type="button" onClick={onNew} disabled={busy} className="mb-6 flex items-center gap-2 rounded-xl border border-rule bg-surface px-3 py-3 text-sm font-medium disabled:opacity-50"><Plus className="size-4"/> ახალი საუბარი</button>
    <p className="mb-2 px-3 text-xs text-petrol/70">საუბრები</p>
    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">{rows.map(row => <div key={row.id} className={`flex items-start rounded-xl ${activeId === row.id ? "bg-petrol/5" : "hover:bg-petrol/5"}`}>
      <button type="button" disabled={busy} onClick={() => onOpen(row.id)} className="min-w-0 flex-1 px-3 py-3 text-left text-sm disabled:opacity-50"><span className="block truncate">{row.name || "ახალი საუბარი"}</span><span className="mt-1 block truncate text-[11px] text-petrol/70">{row.ownerName}</span><span className="mt-1 block text-[11px] text-petrol/70">{new Date(row.updateTime).toLocaleString("ka-GE", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} · {row.reserved ? "≤ " : ""}{money(row.spent + row.reserved)}</span>{!row.hasTranscript && <span className="mt-1 block text-[11px] text-petrol/70">შეტყობინებები ძველ მოწყობილობაზეა</span>}{row.published && <span className="mt-1 flex items-center gap-1 text-[11px] text-petrol/70"><Check className="size-3"/> განთავსდა</span>}</button>
      {row.ownerUid === ownerUid && <details className="relative mt-2 mr-1"><summary aria-label={`${row.name || "ახალი საუბარი"}: მოქმედებები`} className="cursor-pointer list-none rounded-lg p-2 text-petrol/70"><MoreHorizontal className="size-4"/></summary><div className="absolute top-9 right-0 z-10 rounded-xl border border-rule bg-surface p-1 shadow-lg"><button type="button" disabled={busy} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); onDelete(row); }} className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/5 disabled:opacity-50"><Trash2 className="size-3.5"/> წაშლა</button></div></details>}
    </div>)}</div>
  </nav>;
}
