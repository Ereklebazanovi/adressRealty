"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, Pencil, Plus, Save, Trash2 } from "lucide-react";
import {
  deleteBroker,
  newBrokerId,
  saveBroker,
  swapBrokerOrder,
  watchBrokers,
} from "@/lib/firebase/brokers-admin";
import { BROKER_LANGUAGES, type Broker, type BrokerLanguage } from "@/lib/brokers";
import { localeMeta, sourceLocale, type Locale } from "@/lib/i18n";
import { blankLocalized } from "@/lib/tour-packages";
import { cn } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { LocaleSwitch } from "./controls";
import { Field, FieldLabel } from "./field";
import { ImageUpload } from "./image-upload";
import { refreshSite } from "./refresh-site";
import { TranslateButton } from "./translate-button";
import { Badge, Button, Callout, EmptyState, ROW, Table, TableFrame, Td, Th } from "./ui";
import { brokersUi } from "./copy";

/**
 * /admin/brokers - who sells, in the order the site shows them.
 *
 * The name is written per script by hand and never machine-translated (a
 * translator would turn "Gubi" into a word); the role goes through the
 * translate button like any other copy.
 */

function freshBroker(order: number): Broker {
  return {
    id: newBrokerId(),
    name: blankLocalized(),
    role: blankLocalized(),
    photo: "",
    languages: ["ka"],
    allProjects: true,
    projects: [],
    order,
    active: true,
  };
}

export function BrokersAdmin({ projects }: { projects: { slug: string; name: string }[] }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Broker[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Broker | null>(null);
  const [locale, setLocale] = useState<Locale>(sourceLocale);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string }
  >({ kind: "idle" });

  useEffect(
    () =>
      watchBrokers(
        (next) => {
          setRows(next);
          setError(null);
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  // The role only: names are not for a translator.
  const targets = useMemo(() => (draft ? [{ id: "role", value: draft.role }] : []), [draft]);

  async function onSave() {
    if (!draft || !user) return;
    if (!draft.name[sourceLocale].trim()) {
      setStatus({ kind: "error", text: brokersUi.invalid });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await saveBroker(draft, user.uid);
      const refreshed = await refreshSite(user);
      setDraft(null);
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? brokersUi.saved : brokersUi.savedDelayed });
    } catch {
      setStatus({ kind: "error", text: brokersUi.failed });
    }
  }

  async function onMove(index: number, delta: -1 | 1) {
    if (!rows || !user) return;
    const a = rows[index];
    const b = rows[index + delta];
    if (!a || !b) return;
    const ordered = a.order === b.order ? { ...b, order: b.order + delta } : b;
    await swapBrokerOrder(a, ordered, user.uid);
    await refreshSite(user);
  }

  async function onDelete(broker: Broker) {
    if (!user || !confirm(brokersUi.removeConfirm)) return;
    await deleteBroker(broker.id);
    await refreshSite(user);
  }

  const nextOrder = (rows ?? []).reduce((max, entry) => Math.max(max, entry.order), 0) + 10;
  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];

  return (
    <div className="flex flex-col gap-4">
      {!draft && (
        <div>
          <Button
            variant="primary"
            icon={<Plus className="size-3.5" />}
            onClick={() => {
              setDraft(freshBroker(nextOrder));
              setStatus({ kind: "idle" });
            }}
          >
            {brokersUi.add}
          </Button>
        </div>
      )}

      {status.kind === "ok" && (
        <Callout tone="success" icon={<Check className="size-3.5" />}>
          {status.text}
        </Callout>
      )}
      {status.kind === "error" && !draft && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {status.text}
        </Callout>
      )}

      {draft && (
        <section className="flex flex-col gap-4 rounded-lg border border-rule bg-surface p-4 sm:p-5">
          <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <ImageUpload
              label={brokersUi.photo}
              value={draft.photo || undefined}
              onUploaded={(image) => setDraft({ ...draft, photo: image.url })}
              onClear={() => setDraft({ ...draft, photo: "" })}
            />
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <LocaleSwitch active={locale} onChange={setLocale} />
                <TranslateButton
                  targets={targets}
                  source={locale}
                  onApply={(filled) =>
                    setDraft((prev) => {
                      if (!prev) return prev;
                      const role = { ...prev.role };
                      for (const { locale: code, text } of filled) role[code] = text;
                      return { ...prev, role };
                    })
                  }
                />
              </div>
              <Field
                label={`${brokersUi.fieldName} · ${localeMeta[locale].label}`}
                hint={brokersUi.fieldNameHint}
                required={locale === sourceLocale}
                value={draft.name[locale]}
                onChange={(value) => setDraft({ ...draft, name: { ...draft.name, [locale]: value } })}
              />
              <Field
                label={`${brokersUi.fieldRole} · ${localeMeta[locale].label}`}
                value={draft.role[locale]}
                onChange={(value) => setDraft({ ...draft, role: { ...draft.role, [locale]: value } })}
              />
            </div>
          </div>

          <div>
            <FieldLabel>{brokersUi.fieldLanguages}</FieldLabel>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(Object.keys(BROKER_LANGUAGES) as BrokerLanguage[]).map((code) => (
                <PickChip
                  key={code}
                  active={draft.languages.includes(code)}
                  label={BROKER_LANGUAGES[code]}
                  onClick={() => setDraft({ ...draft, languages: toggle(draft.languages, code) })}
                />
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>{brokersUi.fieldProjects}</FieldLabel>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <PickChip
                active={draft.allProjects}
                label={brokersUi.allProjects}
                onClick={() => setDraft({ ...draft, allProjects: !draft.allProjects })}
              />
              {!draft.allProjects &&
                projects.map((project) => (
                  <PickChip
                    key={project.slug}
                    active={draft.projects.includes(project.slug)}
                    label={project.name}
                    onClick={() => setDraft({ ...draft, projects: toggle(draft.projects, project.slug) })}
                  />
                ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-[0.83rem] text-petrol">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
              className="size-4 accent-brand-600"
            />
            {brokersUi.fieldActive}
          </label>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Save className="size-3.5" />}
              busy={status.kind === "busy"}
              onClick={() => void onSave()}
            >
              {brokersUi.save}
            </Button>
            <Button onClick={() => setDraft(null)}>{brokersUi.cancel}</Button>
          </div>
          {status.kind === "error" && (
            <div role="alert">
              <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
                {status.text}
              </Callout>
            </div>
          )}
        </section>
      )}

      {error ? (
        <EmptyState text={error} />
      ) : rows === null ? null : rows.length === 0 ? (
        <EmptyState text={brokersUi.empty} />
      ) : (
        <TableFrame>
          <Table minWidth="34rem">
            <thead>
              <tr>
                <Th>{brokersUi.fieldName}</Th>
                <Th className="w-40">{brokersUi.fieldProjects}</Th>
                <Th className="w-56 text-right">{""}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((broker, index) => (
                <tr key={broker.id} className={ROW}>
                  <Td>
                    <p className="font-medium text-petrol">{broker.name.ka}</p>
                    <p className="text-[0.74rem] text-petrol/70">{broker.role.ka}</p>
                    <div className="mt-1">
                      <Badge tone={broker.active ? "positive" : "neutral"}>
                        {broker.active ? brokersUi.active : brokersUi.hidden}
                      </Badge>
                    </div>
                  </Td>
                  <Td className="text-[0.78rem] text-petrol/80">
                    {broker.allProjects ? brokersUi.coversAll : brokersUi.covers(broker.projects.length)}
                  </Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<ArrowUp className="size-3.5" />} title={brokersUi.moveUp} disabled={index === 0} onClick={() => void onMove(index, -1)} />
                      <Button size="sm" variant="ghost" icon={<ArrowDown className="size-3.5" />} title={brokersUi.moveDown} disabled={index === rows.length - 1} onClick={() => void onMove(index, 1)} />
                      <Button
                        size="sm"
                        icon={<Pencil className="size-3.5" />}
                        onClick={() => {
                          setDraft(structuredClone(broker));
                          setStatus({ kind: "idle" });
                        }}
                      >
                        {brokersUi.edit}
                      </Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} title={brokersUi.remove} onClick={() => void onDelete(broker)} />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

function PickChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center rounded-md border px-2.5 text-[0.76rem] transition-colors",
        active
          ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700"
          : "border-rule text-petrol/80 hover:text-petrol",
      )}
    >
      {label}
    </button>
  );
}
