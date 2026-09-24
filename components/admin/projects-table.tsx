"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  DownloadCloud,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  REPO_PROJECT_COUNT,
  deleteProject,
  seedProjectsFromRepo,
  watchProjects,
  type ProjectRow,
} from "@/lib/firebase/projects-admin";
import { readSettingsOnce } from "@/lib/firebase/settings-admin";
import { locales, localeMeta, pick } from "@/lib/i18n";
import {
  LOCALIZED_FIELDS,
  headlineOf,
  projectProblems,
  type ProjectDoc,
} from "@/lib/projects";
import { DEFAULT_SETTINGS, gelFromUsd } from "@/lib/settings";
import { cn, formatAmount } from "@/lib/utils";
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  DOTS,
  EmptyState,
  IconButton,
  IconLink,
  IconNavLink,
  ROW,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import { PROJECT_STATUS_TONE, formatWhen, statusLabel, ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";

/**
 * The projects list.
 *
 * Same live-subscription shape as the leads table, and the same reason: two
 * brokers editing the portfolio should see each other's work without
 * refreshing. Unlike leads, this one is also the way in to the editor, so the
 * row's job is to say at a glance whether a project is finished — hence the
 * publishable dot and the per-language completeness dots rather than more
 * figures.
 *
 * The lari column is read-only and derived: it is the same conversion the
 * site does, shown here so the effect of changing the rate in
 * /admin/settings is visible on the portfolio it actually changes.
 */
export function ProjectsTable({
  liveUsdToGel,
}: {
  /** The National Bank's rate, read by the page; null when NBG did not answer. */
  liveUsdToGel: number | null;
}) {
  const { user } = useAuth();

  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string | null>(null);

  /** Which row is asking "are you sure", by slug. */
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  /**
   * The panel's fallback rate, used only when `liveUsdToGel` is null - the
   * same order the site follows, so this column prints what a visitor sees.
   *
   * Read once and never subscribed: it changes about as often as the office
   * changes banks, and a snapshot listener here would be a second live query
   * on every projects page view for a number in a caption.
   */
  const [usdToGel, setUsdToGel] = useState(DEFAULT_SETTINGS.usdToGel);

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

  useEffect(() => {
    let alive = true;
    readSettingsOnce()
      // A failed read is not worth a message here: the column falls back to
      // the repo default, which is the same number the site would use.
      .then((record) => alive && setUsdToGel(record.settings.usdToGel))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function onSeed() {
    if (!user || seeding) return;
    setSeeding(true);
    setSeedResult(null);
    try {
      const { imported, backfilled, planIds } = await seedProjectsFromRepo(
        user.uid,
      );
      const parts: string[] = [];
      if (imported) parts.push(`${ui.projectsImported}: ${imported}`);
      if (backfilled) parts.push(`${ui.projectsBackfilled}: ${backfilled}`);
      if (planIds) parts.push(`${ui.projectsPlanIds}: ${planIds}`);
      setSeedResult(parts.length ? parts.join(" · ") : ui.projectsImportedNone);
      if (imported || backfilled || planIds) await refreshSite(user);
    } catch {
      setSeedResult(ui.projectsImportError);
    } finally {
      setSeeding(false);
    }
  }

  async function onDelete(slug: string) {
    if (deleting) return;
    setDeleting(slug);
    setError(null);
    try {
      await deleteProject(slug);
      // The row leaves on the snapshot, not on this call — but the site is
      // prerendered, so the page it was on has to be purged too.
      await refreshSite(user);
      setConfirming(null);
    } catch {
      setError(ui.projectDeleteError);
    } finally {
      setDeleting(null);
    }
  }

  if (error && rows.length === 0) return <EmptyState text={error} />;

  return (
    <div className="flex flex-col gap-3">
      {/* The collection runs beside lib/data.ts as a fallback, and a broker
          editing here would otherwise reasonably expect one source of truth.
          Saying so is cheaper than the support conversation. */}
      <Callout icon={<Info className="size-3.5 text-brand-600" />}>
        {ui.projectsParallel}
      </Callout>

      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink
          href="/admin/projects/new"
          variant="primary"
          icon={<Plus className="size-4" />}
        >
          {ui.projectNewAction}
        </ButtonLink>

        <Button
          onClick={() => void onSeed()}
          disabled={seeding}
          busy={seeding}
          title={ui.projectsImportHint}
          icon={<DownloadCloud className="size-3.5" />}
        >
          {`${ui.projectsImport} (${REPO_PROJECT_COUNT})`}
        </Button>

        {seedResult && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-[0.78rem]",
              seedResult === ui.projectsImportError
                ? "text-danger"
                : "text-[#15803d] dark:text-[#6ee7a0]",
            )}
          >
            {seedResult === ui.projectsImportError ? (
              <AlertTriangle className="size-3.5" />
            ) : (
              <Check className="size-3.5" />
            )}
            {seedResult}
          </span>
        )}
      </div>

      {error && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {error}
        </Callout>
      )}

      {loading ? (
        <EmptyState text={ui.loading} />
      ) : rows.length === 0 ? (
        <EmptyState text={ui.projectsEmpty} />
      ) : (
        <TableFrame>
          <Table minWidth="58rem">
            <thead>
              <tr>
                <Th>{ui.colName}</Th>
                <Th className="w-28">{ui.colStatus}</Th>
                <Th className="w-32">{ui.colLocation}</Th>
                <Th className="w-34">{ui.colPrice}</Th>
                <Th className="hidden w-36 lg:table-cell">{ui.colPlans}</Th>
                <Th className="hidden w-36 md:table-cell">
                  {ui.colLanguages}
                </Th>
                <Th className="hidden w-32 sm:table-cell">
                  {ui.colUpdated}
                </Th>
                <Th className="w-30 text-right">{ui.colActions}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const ready = projectProblems(row).length === 0;
                // The site's own "from" figure, sold apartments left out, so
                // this column and the card on the site cannot disagree.
                const cheapest = headlineOf(row.plans).priceUsd;

                return (
                  <tr key={row.slug} className={ROW}>
                    <Td>
                      <span className="flex items-start gap-2">
                        <span
                          className={cn(
                            "mt-1.5 size-1.5 shrink-0 rounded-full",
                            ready ? DOTS.positive : DOTS.neutral,
                          )}
                          title={ready ? ui.publishable : ui.notPublishable}
                        />
                        <span className="min-w-0">
                          {/* The name is still the main way in: the pencil
                              exists for reach, not instead of this. */}
                          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <Link
                              href={`/admin/projects/${row.slug}`}
                              className="font-medium text-petrol hover:text-brand-700"
                            >
                              {row.name || row.slug}
                            </Link>
                            {/* Beside the name, not in a column: the table is
                                already seven wide, and "why is this not on the
                                site" is a question asked of one row. */}
                            {row.visibility === "vip" && (
                              <Badge tone="purple" title={ui.vipBadgeTitle}>
                                {ui.vipBadge}
                              </Badge>
                            )}
                          </span>
                          <span className="mt-0.5 block truncate text-[0.72rem] text-petrol/70">
                            {row.developer || "-"} · /{row.slug}
                          </span>
                        </span>
                      </span>
                    </Td>

                    <Td>
                      <Badge tone={PROJECT_STATUS_TONE[row.status]} dot>
                        {statusLabel(row.status)}
                      </Badge>
                    </Td>

                    {/* The panel speaks Georgian, so the location reads in
                        Georgian — and falls back through the chain when
                        nobody has written it yet. */}
                    <Td className="text-petrol/80">
                      {pick(row.location, "ka") || "-"}
                    </Td>

                    <Td className="whitespace-nowrap tabular-nums">
                      {cheapest > 0 ? (
                        <>
                          <span className="block text-petrol">
                            ${formatAmount(cheapest)}
                          </span>
                          {/* The same estimate the site prints, from the rate
                              in /admin/settings. */}
                          <span className="mt-0.5 block text-[0.72rem] text-petrol/70">
                            ≈ ₾{formatAmount(gelFromUsd(cheapest, liveUsdToGel ?? usdToGel))}
                          </span>
                        </>
                      ) : (
                        <span className="text-petrol/70">-</span>
                      )}
                    </Td>

                    <Td className="hidden lg:table-cell">
                      {row.plans.length === 0 ? (
                        <span className="text-petrol/70">-</span>
                      ) : (
                        <span
                          title={row.plans
                            .map((plan) => pick(plan.name, "ka") || "-")
                            .join(" · ")}
                          className="block truncate text-petrol/80"
                        >
                          {row.plans.length} ·{" "}
                          {row.plans
                            .map((plan) => pick(plan.name, "ka") || "-")
                            .join(", ")}
                        </span>
                      )}
                    </Td>

                    <Td className="hidden md:table-cell">
                      <LocaleDots doc={row} />
                    </Td>

                    <Td className="hidden text-[0.74rem] whitespace-nowrap text-petrol/70 tabular-nums sm:table-cell">
                      {formatWhen(row.updatedAt)}
                    </Td>

                    <Td>
                      {confirming === row.slug ? (
                        <span className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="dangerSolid"
                            busy={deleting === row.slug}
                            disabled={deleting === row.slug}
                            onClick={() => void onDelete(row.slug)}
                          >
                            {ui.deleteYes}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirming(null)}
                          >
                            {ui.cancel}
                          </Button>
                        </span>
                      ) : (
                        <span className="flex items-center justify-end gap-1">
                          <IconNavLink
                            href={`/admin/projects/${row.slug}`}
                            label={ui.actionEdit}
                            icon={<Pencil className="size-3.5" />}
                          />
                          {/*
                           * A full page load, not a client navigation: the
                           * public site is behind the other root layout, and
                           * it opens in its own tab so the broker does not
                           * lose the list. Only offered when the project
                           * would actually render - the site holds back an
                           * unpublishable one, so the link would 404.
                           */}
                          {ready ? (
                            <IconLink
                              href={`/ka/projects/${row.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              label={ui.actionPreview}
                              icon={<ExternalLink className="size-3.5" />}
                            />
                          ) : (
                            <IconButton
                              disabled
                              label={ui.notPublishable}
                              icon={<ExternalLink className="size-3.5" />}
                            />
                          )}
                          <IconButton
                            variant="danger"
                            label={ui.actionDelete}
                            icon={<Trash2 className="size-3.5" />}
                            onClick={() => setConfirming(row.slug)}
                          />
                        </span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

/**
 * Five dots, one per language, filled when all five texts are written.
 *
 * A count would be five numbers to read; the shape of the row is enough to
 * spot the project that only exists in Azerbaijani. Amber is partial, grey is
 * untouched, and neither is an error: only AZ is required.
 */
function LocaleDots({ doc }: { doc: ProjectDoc }) {
  return (
    <span className="flex items-center gap-2">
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
            <span className="text-[0.6rem] leading-none text-petrol/70">
              {localeMeta[locale].label}
            </span>
            <span
              className={cn(
                "size-1.5 rounded-full",
                complete
                  ? DOTS.positive
                  : partial
                    ? DOTS.amber
                    : "bg-petrol/20",
              )}
            />
          </span>
        );
      })}
    </span>
  );
}
