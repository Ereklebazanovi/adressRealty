"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, ShieldAlert, Trash2 } from "lucide-react";
import {
  countProjects,
  deleteAllProjects,
} from "@/lib/firebase/projects-admin";
import { countLeads, deleteAllLeads } from "@/lib/firebase/leads-admin";
import {
  deleteSettings,
  readSettingsOnce,
} from "@/lib/firebase/settings-admin";
import { cn } from "@/lib/utils";
import { FIELD_INPUT, FIELD_SHELL, FieldLabel } from "./field";
import { Button, Callout } from "./ui";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";

/**
 * Emptying the database, on purpose.
 *
 * This exists for one situation: the founder wants to use the system for real
 * and the collections still hold the six demo projects and whatever leads
 * were generated while clicking around. Doing that in the Firebase console is
 * a document-by-document job with no undo and no confirmation, which is a
 * worse version of the same risk.
 *
 * Three separate blocks rather than one "reset everything" button, because
 * they are not equally recoverable and pretending otherwise is how the
 * irreversible one gets pressed casually:
 *
 *  - **projects** is recoverable. The repo still holds the curated six and
 *    the projects screen can re-import them in one click.
 *  - **settings** is recoverable. Deleting the document restores the repo
 *    defaults, which is what the site serves today anyway.
 *  - **leads** is not recoverable by anything. A lead is the only record of
 *    a person who asked to be called back.
 *
 * Each block states its live count before it will do anything, and each
 * requires its own collection name typed in full. A confirmation you can
 * clear by pressing Enter twice is not a confirmation.
 */

type Phase = "idle" | "busy" | "done" | "empty" | "failed" | "denied";

export function ResetPanel() {
  return (
    <div className="flex flex-col gap-3">
      <Callout tone="danger" icon={<ShieldAlert className="size-3.5" />}>
        {ui.resetWarning}
      </Callout>

      {/* Leads first: it is the one that cannot be undone, and burying the
          dangerous thing under the safe ones is how it gets clicked on the
          way past. */}
      <ResetBlock
        title={ui.resetLeadsTitle}
        body={ui.resetLeadsBody}
        confirmWord="leads"
        count={countLeads}
        run={deleteAllLeads}
      />

      <ResetBlock
        title={ui.resetProjectsTitle}
        body={ui.resetProjectsBody}
        confirmWord="projects"
        count={countProjects}
        run={deleteAllProjects}
        /* The showcase is prerendered from this collection, so an emptied
           portfolio is not gone from the site until the cache is dropped. */
        refreshes
      />

      <ResetBlock
        title={ui.resetSettingsTitle}
        body={ui.resetSettingsBody}
        confirmWord="settings"
        // There is one document or there is none, and "1" is the only
        // interesting answer — a 404 means the site is already on defaults.
        count={async () => {
          const record = await readSettingsOnce();
          return record.updatedAt ? 1 : 0;
        }}
        run={async () => {
          await deleteSettings();
          return 1;
        }}
        refreshes
      />
    </div>
  );
}

function ResetBlock({
  title,
  body,
  confirmWord,
  count,
  run,
  refreshes = false,
}: {
  title: string;
  body: string;
  /** Typed in full before the button will fire. The collection's own name. */
  confirmWord: string;
  count: () => Promise<number>;
  /** Returns how many documents went. */
  run: () => Promise<number>;
  /** Purge the site's cached reads afterwards. */
  refreshes?: boolean;
}) {
  const { user } = useAuth();

  const [live, setLive] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [removed, setRemoved] = useState(0);

  useEffect(() => {
    let alive = true;
    count()
      .then((n) => alive && setLive(n))
      .catch(() => alive && setLive(null));
    return () => {
      alive = false;
    };
    // Counted once, when the screen opens. This page is not a dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const armed = typed.trim() === confirmWord && phase !== "busy";

  async function onRun() {
    if (!armed) return;
    setPhase("busy");
    try {
      const n = await run();
      setRemoved(n);
      setLive(0);
      setTyped("");
      setPhase(n === 0 ? "empty" : "done");
      if (refreshes && n > 0) await refreshSite(user);
    } catch (error) {
      const code = (error as { code?: string }).code;
      // Worth separating: an unpublished ruleset looks exactly like a bug
      // from here, and it is the likeliest cause on this project.
      setPhase(code === "permission-denied" ? "denied" : "failed");
      console.error("[reset]", confirmWord, error);
    }
  }

  return (
    <section className="rounded-lg border border-rule bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-4 py-2.5">
        <h2 className="text-[0.82rem] font-semibold text-petrol">{title}</h2>
        <span className="text-[0.74rem] text-petrol/55">
          {ui.resetInDb}:{" "}
          <span className="font-medium text-petrol tabular-nums">
            {live === null ? ui.resetUnknown : `${live} ${ui.resetRows}`}
          </span>
        </span>
      </header>

      <div className="p-4">
        <p className="text-[0.78rem] leading-relaxed text-petrol/70">{body}</p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block w-full sm:w-56">
            <FieldLabel>
              {ui.resetTypeToConfirm}:{" "}
              <code className="font-mono text-danger">{confirmWord}</code>
            </FieldLabel>
            <span
              className={cn(
                "mt-1",
                FIELD_SHELL,
                armed ? "border-danger/60" : "border-rule",
              )}
            >
              <input
                type="text"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={confirmWord}
                autoComplete="off"
                spellCheck={false}
                disabled={phase === "busy"}
                className={FIELD_INPUT}
              />
            </span>
          </label>

          <Button
            variant="dangerSolid"
            disabled={!armed || live === 0}
            busy={phase === "busy"}
            onClick={() => void onRun()}
            icon={<Trash2 className="size-3.5" />}
          >
            {ui.resetRun}
          </Button>
        </div>

        {phase === "done" && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-[0.78rem] text-[#15803d] dark:text-[#6ee7a0]">
            <Check className="size-3.5" />
            {ui.resetDone}: {removed} {ui.resetRows}
          </p>
        )}
        {phase === "empty" && (
          <p className="mt-2.5 text-[0.78rem] text-petrol/60">{ui.resetEmpty}</p>
        )}
        {(phase === "failed" || phase === "denied") && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-[0.78rem] text-danger">
            <AlertTriangle className="size-3.5" />
            {phase === "denied" ? ui.resetDenied : ui.resetFailed}
          </p>
        )}
      </div>
    </section>
  );
}
