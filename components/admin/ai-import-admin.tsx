"use client";

import { useCallback, useEffect, useState } from "react";
import { watchProjects, type ProjectRow } from "@/lib/firebase/projects-admin";
import { useAuth } from "./auth-provider";
import { PackageImport } from "./package-import";
import { ProjectEditor } from "./project-editor";
import { Callout } from "./ui";
import { ui } from "./copy";
import type { BoardImportProps } from "./availability-admin";

/**
 * The package reader stays unchanged, including its per-project IndexedDB
 * key. Reusing the editor keeps confirmed facts/drawings in a form and board
 * rows in the same acknowledged transaction, rather than inventing another
 * write path for this temporary, unlinked page.
 */
export function AiImportAdmin() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [portfolio, setPortfolio] = useState<{ uid: string; rows: ProjectRow[] } | null>(null);
  const [failedUid, setFailedUid] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return watchProjects(rows => { setPortfolio({ uid, rows }); setFailedUid(null); }, () => setFailedUid(uid));
  }, [uid]);

  const rows = portfolio && portfolio.uid === uid ? portfolio.rows : null;
  const selected = rows?.find(row => row.slug === slug);
  return <div className="space-y-5">
    <div className="max-w-3xl space-y-3">
      <h1 className="text-xl font-semibold text-petrol">AI-ით ფაილების წაკითხვა</h1>
      <p className="text-sm text-petrol/80">აირჩიეთ არსებული პროექტი. მიღებული მონაცემები გადაამოწმეთ ფორმაში; ბინების ცხრილსა და პროექტს ცალ-ცალკე შეინახავთ.</p>
      {failedUid === uid ? <Callout tone="danger">{ui.projectLoadError}</Callout> : !rows ? <p role="status" className="text-sm text-petrol/70">{ui.loading}</p> : <label className="block space-y-2 text-sm text-petrol">
        <span>პროექტი</span>
        <select aria-label="პროექტი" value={selected ? slug : ""} disabled={busy} onChange={event => setSlug(event.target.value)} className="min-h-11 w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm text-petrol">
          <option value="">აირჩიეთ პროექტი</option>
          {rows.map(row => <option key={row.slug} value={row.slug}>{row.name || row.slug}{row.visibility === "vip" ? " (VIP)" : ""}</option>)}
        </select>
      </label>}
    </div>
    {selected && <ProjectEditor key={`${uid}:${slug}`} slug={slug} renderBoardImport={props => <ProjectPackageImport {...props} onPageBusyChange={setBusy} />} />}
  </div>;
}

function ProjectPackageImport({ onBusyChange, onPageBusyChange, ...props }: BoardImportProps & { onPageBusyChange: (busy: boolean) => void }) {
  const importing = useCallback((value: boolean) => { onBusyChange?.(value); onPageBusyChange(value); }, [onBusyChange, onPageBusyChange]);
  return <PackageImport {...props} onBusyChange={importing} />;
}
