"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Check, DownloadCloud, Info, Plus } from "lucide-react";
import {
  REPO_PROJECT_COUNT,
  seedProjectsFromRepo,
  watchProjects,
  type ProjectRow,
} from "@/lib/firebase/projects-admin";
import { locales, localeMeta, pick } from "@/lib/i18n";
import {
  LOCALIZED_FIELDS,
  projectProblems,
  type ProjectDoc,
} from "@/lib/projects";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { formatWhen, statusLabel, ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";

/**
 * The projects list.
 *
 * Same live-subscription shape as the leads table, and the same reason: two
 * brokers editing the portfolio should see each other's work without
 * refreshing. Unlike leads, this one is also the way in to the editor, so the
 * row's job is to say at a glance whether a project is finished — hence the
 * per-language completeness dots rather than more figures.
 */
export function ProjectsTable() {
  const { user } = useAuth();

  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);

  useEffect(() => {
    return watchProjects(
      (next) => {
        setRows(next);
        setLoading(false);
        setError(null);
      },
      (caught) => {
        const code = (caught as { code?: string }).code;
        setError(
          code === "permission-denied"
            ? "ამ ექაუნთს პანელზე წვდომა არ აქვს. მიმართეთ ადმინისტრატორს."
            : "პროექტების წაკითხვა ვერ მოხერხდა.",
        );
        setLoading(false);
      },
    );
  }, []);

  async function onSeed() {
    if (!user || seeding) return;
    setSeeding(true);
    setSeedResult(null);
    try {
      const { imported, backfilled } = await seedProjectsFromRepo(user.uid);
      const parts: string[] = [];
      if (imported) parts.push(`${ui.projectsImported}: ${imported}`);
      if (backfilled) parts.push(`${ui.projectsBackfilled}: ${backfilled}`);
      setSeedResult(parts.length ? parts.join(" · ") : ui.projectsImportedNone);
      if (imported || backfilled) await refreshSite(user);
    } catch {
      setSeedResult(ui.projectsImportError);
    } finally {
      setSeeding(false);
    }
  }

  if (error) return <Notice text={error} />;

  return (
    <div>
      {/* The collection runs beside lib/data.ts until the switch is made, and
          a broker editing here would otherwise reasonably expect the site to
          change. Saying so is cheaper than the support conversation. */}
      <p className="flex items-start gap-2.5 rounded-xl border border-rule bg-surface-2 px-4 py-3.5 text-[0.76rem] leading-relaxed text-petrol/65">
        <Info className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        {ui.projectsParallel}
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link
          href="/admin/projects/new"
          className="inline-flex items-center gap-2.5 rounded-xl bg-brand-600 px-5 py-3 text-[0.82rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
        >
          <Plus className="size-4" />
          {ui.projectNew}
        </Link>

        <button
          type="button"
          onClick={() => void onSeed()}
          disabled={seeding}
          title={ui.projectsImportHint}
          className="inline-flex items-center gap-2 rounded-xl border border-rule px-4 py-3 text-[0.8rem] text-petrol/75 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol disabled:opacity-50"
        >
          <DownloadCloud className="size-3.5" />
          {seeding ? ui.saving : `${ui.projectsImport} (${REPO_PROJECT_COUNT})`}
        </button>

        <AnimatePresence>
          {seedResult && (
            <motion.span
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className={cn(
                "inline-flex items-center gap-2 text-[0.8rem]",
                seedResult === ui.projectsImportError
                  ? "text-brand-700"
                  : "text-[#1a6b43] dark:text-[#7fe0b0]",
              )}
            >
              {seedResult === ui.projectsImportError ? (
                <AlertTriangle className="size-4" />
              ) : (
                <Check className="size-4" />
              )}
              {seedResult}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {loading ? (
        <Notice text={ui.loading} />
      ) : rows.length === 0 ? (
        <Notice text={ui.projectsEmpty} />
      ) : (
        <div className="mt-7 overflow-x-auto rounded-2xl border border-rule">
          <table className="w-full min-w-[48rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-rule bg-surface-2">
                <Th>{ui.colName}</Th>
                <Th className="w-[9rem]">{ui.colLocation}</Th>
                <Th className="w-[11rem]">{ui.colPlans}</Th>
                <Th className="w-[12rem]">{ui.colLanguages}</Th>
                <Th className="w-[9rem]">{ui.colUpdated}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const ready = projectProblems(row).length === 0;
                return (
                  <tr
                    key={row.slug}
                    className="border-b border-rule/70 bg-surface transition-colors duration-300 last:border-b-0 hover:bg-surface-2/60"
                  >
                    <Td className="align-top">
                      <Link
                        href={`/admin/projects/${row.slug}`}
                        className="group inline-flex items-start gap-2.5"
                      >
                        <span
                          className={cn(
                            "mt-1.5 size-1.5 shrink-0 rounded-full",
                            ready
                              ? "bg-[#0f6b52] dark:bg-[#4fd6ab]"
                              : "bg-petrol/30",
                          )}
                          title={ready ? ui.publishable : ui.notPublishable}
                        />
                        <span className="min-w-0">
                          <span className="block text-[0.88rem] text-petrol transition-colors group-hover:text-brand-700">
                            {row.name || row.slug}
                          </span>
                          <span className="mt-1 block text-[0.72rem] text-petrol/55">
                            {row.developer || "-"} · {statusLabel(row.status)}
                          </span>
                        </span>
                      </Link>
                    </Td>

                    {/* The panel speaks Georgian, so the location reads in
                        Georgian — and falls back through the chain when
                        nobody has written it yet. */}
                    <Td className="align-top text-[0.8rem] text-petrol/80">
                      {pick(row.location, "ka") || "-"}
                    </Td>

                    <Td className="align-top">
                      {row.plans.length === 0 ? (
                        <span className="text-[0.8rem] text-petrol/45">-</span>
                      ) : (
                        <>
                          <span className="block text-[0.8rem] text-petrol/85">
                            {row.plans.map((p) => pick(p.name, "ka") || "-").join(" · ")}
                          </span>
                          <span className="mt-1 block text-[0.72rem] whitespace-nowrap text-petrol/55 tabular-nums">
                            ${formatAmount(
                              Math.min(...row.plans.map((p) => p.priceFromUsd)),
                            )}
                            {"-დან"}
                          </span>
                        </>
                      )}
                    </Td>

                    <Td className="align-top">
                      <LocaleDots doc={row} />
                    </Td>

                    <Td className="align-top text-[0.76rem] whitespace-nowrap text-petrol/60 tabular-nums">
                      {formatWhen(row.updatedAt)}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Five dots, one per language, filled when all four texts are written.
 *
 * A count would be five numbers to read; the shape of the row is enough to
 * spot the project that only exists in Azerbaijani.
 */
function LocaleDots({ doc }: { doc: ProjectDoc }) {
  return (
    <span className="flex items-center gap-2.5">
      {locales.map((locale) => {
        const filled = LOCALIZED_FIELDS.filter(
          (field) => doc[field][locale],
        ).length;
        const complete = filled === LOCALIZED_FIELDS.length;
        const partial = filled > 0 && !complete;

        return (
          <span
            key={locale}
            title={`${localeMeta[locale].endonym}: ${filled}/${LOCALIZED_FIELDS.length}`}
            className="flex flex-col items-center gap-1"
          >
            <span className="text-[0.6rem] tracking-[0.06em] text-petrol/50">
              {localeMeta[locale].label}
            </span>
            <span
              className={cn(
                "size-1.5 rounded-full",
                complete
                  ? "bg-[#0f6b52] dark:bg-[#4fd6ab]"
                  : partial
                    ? "bg-[#8a6414] dark:bg-[#e5b64a]"
                    : "bg-petrol/20",
              )}
            />
          </span>
        );
      })}
    </span>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p className="mt-7 rounded-2xl border border-rule bg-surface px-6 py-14 text-center text-[0.85rem] text-petrol/60">
      {text}
    </p>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "eyebrow px-5 py-3.5 text-[0.625rem] font-semibold text-petrol/60",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-5 py-4", className)}>{children}</td>;
}
