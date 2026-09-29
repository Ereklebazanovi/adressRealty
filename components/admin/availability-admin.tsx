"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AlertTriangle, Check, ExternalLink, FileDown, Grid3x3, Save, Trash2, Upload } from "lucide-react";
import { BoardConflictError, deleteBoard, readBoardOnce, saveBoard, type StoredBoard } from "@/lib/firebase/availability-admin";
import { readProject } from "@/lib/firebase/projects-admin";
import {
  AVAILABILITY_COLUMNS,
  blocksOf,
  countsOf,
  parseAvailabilitySheet,
  planIndexOf,
  plansOf,
  removedAvailabilityUnits,
  type AvailabilityUnit,
  type SheetProblem,
} from "@/lib/availability";
import type { UnitPlan } from "@/lib/data";
import { XLSX_MIME } from "@/lib/xlsx";
import { readXlsxSheet, XlsxError } from "@/lib/xlsx-read";
import { cn } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { AvailabilityDirectEdit } from "./availability-direct-edit";
import { availabilityWorkbook } from "./availability-template";
import { refreshSite } from "./refresh-site";
import { Button, Callout, SectionCard, Table, TableFrame, Td, Th } from "./ui";
import { availabilityUi as ui, formatWhen } from "./copy";

/**
 * The availability board of one project, on its editor screen, below the
 * project form and saved separately from it (`availability/{slug}`) - see
 * lib/availability.ts for why the two are apart.
 *
 * The direct board handles daily changes. Excel remains the bulk path, read
 * in the browser; if one row is wrong the panel lists every problem and saves
 * nothing. An upload also names omitted apartments before replacing the
 * board, because a missing row could be a sale or a broken spreadsheet.
 */

type Pending = { fileName: string; units: AvailabilityUnit[]; problems: SheetProblem[]; basis: StoredBoard | null };
type Status = { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string };

const SHOWN_PROBLEMS = 60;

/**
 * A capture of the board on a project page, with sample data (next-address-
 * batumi in the local harness, 2026-09-28): what the upload is for, shown
 * rather than described.
 */
const PREVIEW = "/admin/availability-preview.webp";

function download(units: readonly AvailabilityUnit[], slug: string, plans: readonly UnitPlan[]) {
  // The layout names as the broker writes them: Georgian first, the way the
  // project editor asks for them.
  const planNames = plans.map((plan) => plan.name.ka || plan.name.en).filter(Boolean);
  const bytes = availabilityWorkbook(units, planNames);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}-availability.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick, as in requests-export.ts: some browsers start
  // the download asynchronously and a revoked URL arrives as an empty file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function problemText(problem: SheetProblem): string {
  if (problem.code === "no-header") {
    const column = AVAILABILITY_COLUMNS.find((entry) => entry.key === problem.column);
    return column ? ui.problems.missingColumn(column.header) : ui.problems["no-header"];
  }
  if (problem.code === "duplicate") return ui.problems.duplicate(problem.firstRow ?? 0);
  return ui.problems[problem.code];
}

export function AvailabilityAdmin({ slug }: { slug: string }) {
  const { user } = useAuth();
  const [board, setBoard] = useState<StoredBoard | null | undefined>(undefined);
  const [plans, setPlans] = useState<UnitPlan[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [ackRemoved, setAckRemoved] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  useEffect(() => {
    void readBoardOnce(slug).then(setBoard, () => setBoard(null));
    void readProject(slug).then((doc) => setPlans(doc?.plans ?? []), () => setPlans([]));
  }, [slug]);

  async function onPick(file: File | undefined) {
    if (!file) return;
    setStatus({ kind: "busy" });
    setAckRemoved(false);
    try {
      const sheet = await readXlsxSheet(new Uint8Array(await file.arrayBuffer()));
      setPending({ fileName: file.name, basis: board ?? null, ...parseAvailabilitySheet(sheet.rows, sheet.dates) });
      setStatus({ kind: "idle" });
    } catch (error) {
      setPending(null);
      const code = error instanceof XlsxError ? error.code : "not-xlsx";
      setStatus({
        kind: "error",
        text: code === "too-large" ? ui.fileTooLarge : code === "no-sheet" ? ui.fileNoSheet : ui.fileNotXlsx,
      });
    }
  }

  async function onSave() {
    if (!pending || pending.problems.length > 0 || !user) return;
    const removed = pending.basis ? removedAvailabilityUnits(pending.basis.units, pending.units) : [];
    if (removed.length > 0 && !ackRemoved) return;
    setStatus({ kind: "busy" });
    try {
      const saved = await saveBoard(slug, pending.units, pending.fileName, user.uid, pending.basis);
      const refreshed = await refreshSite(user);
      setBoard(saved);
      setPending(null);
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? ui.saved : ui.savedDelayed });
    } catch (error) {
      if (error instanceof BoardConflictError) {
        setBoard(await readBoardOnce(slug).catch(() => null));
        setPending(null);
        setStatus({ kind: "error", text: ui.conflict });
      } else {
        setStatus({ kind: "error", text: ui.failed });
      }
    }
  }

  async function onRemove() {
    if (!user || !confirm(ui.removeConfirm)) return;
    setStatus({ kind: "busy" });
    try {
      await deleteBoard(slug);
      await refreshSite(user);
      setBoard(null);
      setPending(null);
      setStatus({ kind: "ok", text: ui.saved });
    } catch {
      setStatus({ kind: "error", text: ui.failed });
    }
  }

  const busy = status.kind === "busy";

  return (
    <SectionCard id="availability-board" icon={<Grid3x3 className="size-3.5" />} title={ui.title} hint={ui.hint}>
      <div className="flex flex-col gap-4">
        {board && <AvailabilityDirectEdit slug={slug} board={board} onChanged={setBoard} />}
        <details open={!board} className="rounded-md border border-rule bg-surface-2 px-4 py-3">
          <summary className="cursor-pointer text-[0.82rem] font-medium text-petrol">
            {board ? ui.bulkTitle : ui.firstUploadTitle}
          </summary>
          <div className="mt-4 flex flex-col gap-4">
        {/*
         * What this is for, before any button. Added 2026-09-28, when the
         * first person to download the template asked whether the feature was
         * needed at all: the section said how to use it and never what it
         * does. The picture is open until a board exists, then folded away.
         */}
        <p className="text-[0.83rem] leading-relaxed text-petrol/85">{ui.purpose}</p>
        {board !== undefined && (
          <details open={!board} className="rounded-md border border-rule bg-surface-2 px-4 py-3">
            <summary className="cursor-pointer text-[0.8rem] font-medium text-petrol">{ui.previewTitle}</summary>
            <Image
              src={PREVIEW}
              alt={ui.previewAlt}
              width={1400}
              height={791}
              sizes="(min-width: 1024px) 900px, 100vw"
              className="mt-3 w-full rounded-md border border-rule"
            />
            <p className="mt-2 text-[0.72rem] text-petrol/70">{ui.previewCaption}</p>
          </details>
        )}
        <div>
          <p className="text-[0.8rem] font-medium text-petrol">{ui.stepsTitle}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[0.8rem] leading-relaxed text-petrol/85">
            {ui.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.83rem] text-petrol">
            {board === undefined
              ? ""
              : board
                ? ui.current(board.fileName, board.units.length, formatWhen(board.updatedAt))
                : ui.none}
          </p>
          {board && (
            <a
              href={`/ka/projects/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[0.76rem] text-petrol/80 hover:text-petrol hover:underline"
            >
              <ExternalLink className="size-3.5" />
              {ui.openPublic}
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<FileDown className="size-3.5" />} onClick={() => download(board?.units ?? [], slug, plans)}>
            {board ? ui.downloadCurrent : ui.download}
          </Button>
          <label
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3 text-[0.78rem] font-medium text-on-brand hover:bg-brand-700",
              busy && "pointer-events-none opacity-60",
            )}
          >
            <Upload className="size-3.5" />
            {busy ? ui.reading : ui.upload}
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(event) => {
                void onPick(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {board && (
            <Button variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => void onRemove()} disabled={busy}>
              {ui.remove}
            </Button>
          )}
        </div>

        {status.kind === "ok" && (
          <Callout tone="success" icon={<Check className="size-3.5" />}>
            {status.text}
          </Callout>
        )}
        {status.kind === "error" && (
          <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
            {status.text}
          </Callout>
        )}

        {pending && pending.problems.length > 0 && <Problems problems={pending.problems} />}
        {pending && pending.problems.length === 0 && (
          <Checked
            pending={pending}
            current={pending.basis?.units ?? []}
            ackRemoved={ackRemoved}
            onAckRemoved={setAckRemoved}
            plans={plans}
            busy={busy}
            onSave={() => void onSave()}
            onCancel={() => setPending(null)}
          />
        )}

        <details className="rounded-md border border-rule bg-surface-2 px-4 py-3 text-[0.8rem] text-petrol/85">
          <summary className="cursor-pointer font-medium text-petrol">{ui.guideTitle}</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
            {ui.guide.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
          </div>
        </details>
      </div>
    </SectionCard>
  );
}

function Problems({ problems }: { problems: SheetProblem[] }) {
  const shown = problems.slice(0, SHOWN_PROBLEMS);
  return (
    <div className="flex flex-col gap-3">
      <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
        {ui.problemsTitle(problems.length)}
      </Callout>
      <TableFrame>
        <Table minWidth="34rem">
          <thead>
            <tr>
              <Th className="w-20">{ui.colRow}</Th>
              <Th className="w-40">{ui.colColumn}</Th>
              <Th>{ui.colProblem}</Th>
              <Th className="w-32">{ui.colValue}</Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((problem, index) => (
              <tr key={index}>
                <Td className="tabular-nums">{problem.row}</Td>
                <Td className="text-[0.78rem]">
                  {AVAILABILITY_COLUMNS.find((column) => column.key === problem.column)?.header ?? "-"}
                </Td>
                <Td className="text-[0.8rem]">{problemText(problem)}</Td>
                <Td className="text-[0.78rem] break-all text-petrol/80">{problem.value || "-"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableFrame>
      {problems.length > shown.length && (
        <p className="text-[0.76rem] text-petrol/80">{ui.more(problems.length - shown.length)}</p>
      )}
    </div>
  );
}

function Checked({
  pending,
  current,
  ackRemoved,
  onAckRemoved,
  plans,
  busy,
  onSave,
  onCancel,
}: {
  pending: Pending;
  current: readonly AvailabilityUnit[];
  ackRemoved: boolean;
  onAckRemoved: (value: boolean) => void;
  plans: UnitPlan[];
  busy: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const counts = countsOf(pending.units);
  const floors = pending.units.map((unit) => unit.floor);
  const blocks = blocksOf(pending.units).filter(Boolean);
  // A warning, not an error: an unmatched layout still shows, as text.
  const unmatched = plansOf(pending.units).filter((plan) => planIndexOf(plan, plans) < 0);
  const removed = removedAvailabilityUnits(current, pending.units);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-rule bg-surface-2 p-4">
      <p className="text-[0.85rem] font-medium text-petrol">{ui.checked(pending.units.length)}</p>
      <ul className="flex flex-col gap-1 text-[0.8rem] text-petrol/85">
        <li>{ui.counts(counts.available, counts.reserved, counts.sold)}</li>
        <li>{ui.floors(Math.min(...floors), Math.max(...floors))}</li>
        {blocks.length > 0 && <li>{ui.blocks(blocks.join(", "))}</li>}
      </ul>
      {unmatched.length > 0 && plans.length > 0 && (
        <Callout tone="info" icon={<AlertTriangle className="size-3.5" />}>
          {ui.unmatched(unmatched.join(", "))}
        </Callout>
      )}
      {removed.length > 0 && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          <p>{ui.removedWarning(removed.length)}</p>
          <p className="mt-1 text-[0.75rem]">{removed.slice(0, 12).map((unit) => `${unit.block} ${unit.number}`.trim()).join(", ")}{removed.length > 12 ? ` +${removed.length - 12}` : ""}</p>
          <label className="mt-2 flex items-start gap-2 text-[0.76rem]">
            <input type="checkbox" checked={ackRemoved} onChange={(event) => onAckRemoved(event.target.checked)} />
            {ui.confirmRemoved}
          </label>
        </Callout>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={<Save className="size-3.5" />} busy={busy} disabled={removed.length > 0 && !ackRemoved} onClick={onSave}>
          {ui.save}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {ui.cancel}
        </Button>
      </div>
    </div>
  );
}
