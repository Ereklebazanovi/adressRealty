"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { readPageOnce, resetPage, savePage } from "@/lib/firebase/pages-admin";
import { localeMeta, sourceLocale, type Locale, type Localized } from "@/lib/i18n";
import { PAGE_LIMITS, type LocalizedBlock, type PageId } from "@/lib/pages";
import { cn } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { LocaleSwitch } from "./controls";
import { Field, FieldLabel, FIELD_SHELL } from "./field";
import { ImageUpload } from "./image-upload";
import { refreshSite } from "./refresh-site";
import { TranslateButton } from "./translate-button";
import { Button, Callout } from "./ui";
import { formatWhen, pageUi } from "./copy";

/**
 * The form for one `pages/{id}` document - VIP, Why Georgia, About, Home - drawn
 * from a layout: the page's fields top to bottom, in the order a visitor
 * reads them. Extracted from the VIP screen (2026-09-27) when the second page
 * arrived, so each page states *what* it has and this file owns *how* a
 * broker edits it: one language at a time, translate, save the whole page,
 * or go back to the repo's words.
 */

type KeysOf<T, V> = { [K in keyof T]: T[K] extends V ? K : never }[keyof T] & string;

export type EditorEntry<T> =
  /**
   * A group heading inside the form, e.g. one place on Why Georgia. `hint`
   * for what a broker cannot see from the form - that a section is shared
   * with another page, say.
   */
  | { kind: "heading"; label: string; hint?: string }
  | { kind: "text"; key: KeysOf<T, Localized>; label: string; rows: number }
  | {
      kind: "list";
      key: KeysOf<T, LocalizedBlock[]>;
      label: string;
      hint?: string;
      /** May be emptied entirely - the site then hides the section. */
      optional?: boolean;
      /** Fewer rows than `PAGE_LIMITS.maxBlocks`, where the design holds fewer. */
      max?: number;
      itemTitle?: string;
      itemBody?: string;
    }
  | { kind: "image"; key: KeysOf<T, string>; label: string; hint?: string };

const EMPTY: Localized = { az: "", tr: "", en: "", ka: "", ru: "" };

export function TextArea({
  label,
  value,
  onChange,
  rows,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
  required?: boolean;
}) {
  return (
    <label className="block">
      <FieldLabel required={required}>{label}</FieldLabel>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        className={cn(
          FIELD_SHELL,
          "mt-1 h-auto w-full resize-y border-rule py-2 text-[0.83rem] leading-relaxed text-petrol outline-none",
        )}
      />
    </label>
  );
}

export function PageEditor<T extends object>({
  id,
  parse,
  defaults,
  layout,
}: {
  id: PageId;
  parse: (data: unknown) => T;
  defaults: T;
  layout: EditorEntry<T>[];
}) {
  const { user } = useAuth();
  const [draft, setDraft] = useState<T | null>(null);
  const [savedDraft, setSavedDraft] = useState<T | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [active, setActive] = useState<Locale>(sourceLocale);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string }
  >({ kind: "idle" });

  useEffect(() => {
    void readPageOnce(id, parse).then((record) => {
      setDraft(record.content);
      setSavedDraft(record.content);
      setSavedAt(record.updatedAt);
    });
  }, [id, parse]);

  // Untyped from here on: the layout's keys are checked against `T` where
  // the layout is written, and this reads and writes through them.
  const fields = draft as Record<string, unknown> | null;
  const textOf = (key: string) => fields?.[key] as Localized;
  const blocksOf = (key: string) => fields?.[key] as LocalizedBlock[];
  // All editor paths replace the changed branch. Comparing with the last
  // persisted snapshot also catches photo uploads and translations.
  const dirty =
    savedDraft !== null &&
    draft !== null &&
    JSON.stringify(draft) !== JSON.stringify(savedDraft);

  const targets = useMemo(() => {
    if (!fields) return [];
    const out: { id: string; value: Localized }[] = [];
    for (const entry of layout) {
      if (entry.kind === "text") out.push({ id: entry.key, value: fields[entry.key] as Localized });
      else if (entry.kind === "list")
        (fields[entry.key] as LocalizedBlock[]).forEach((block, index) => {
          out.push({ id: `${entry.key}.${index}.title`, value: block.title });
          out.push({ id: `${entry.key}.${index}.body`, value: block.body });
        });
    }
    return out;
  }, [fields, layout]);

  if (!draft || !fields) return null;

  const update = (key: string, value: unknown) => {
    setStatus((previous) => (previous.kind === "busy" ? previous : { kind: "idle" }));
    setDraft((prev) => (prev ? ({ ...prev, [key]: value } as T) : prev));
  };

  function applyTranslation(filled: { id: string; locale: Locale; text: string }[]) {
    setStatus((previous) => (previous.kind === "busy" ? previous : { kind: "idle" }));
    setDraft((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev) as Record<string, unknown>;
      for (const { id: target, locale, text } of filled) {
        const [key, index, part] = target.split(".");
        if (index === undefined) {
          (next[key] as Localized)[locale] = text;
        } else {
          const block = (next[key] as LocalizedBlock[])[Number(index)];
          if (block) block[part as "title" | "body"][locale] = text;
        }
      }
      return next as T;
    });
  }

  async function onSave() {
    if (!draft || !user || status.kind === "busy") return;
    const missing = layout.some((entry) =>
      entry.kind === "text"
        ? !textOf(entry.key)[sourceLocale].trim()
        : entry.kind === "list"
          ? blocksOf(entry.key).some((block) => !block.title[sourceLocale].trim())
          : false,
    );
    if (missing) {
      setStatus({ kind: "error", text: pageUi.missingSource });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await savePage(id, draft, user.uid);
      const refreshed = await refreshSite(user);
      setSavedDraft(draft);
      setSavedAt(new Date());
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? pageUi.savedLive : pageUi.savedDelayed });
    } catch {
      setStatus({ kind: "error", text: pageUi.saveFailed });
    }
  }

  async function onReset() {
    if (!user || status.kind === "busy" || !confirm(pageUi.resetConfirm)) return;
    setStatus({ kind: "busy" });
    try {
      await resetPage(id);
      const refreshed = await refreshSite(user);
      setDraft(structuredClone(defaults));
      setSavedDraft(defaults);
      setSavedAt(null);
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? pageUi.resetLive : pageUi.resetDelayed });
    } catch {
      setStatus({ kind: "error", text: pageUi.saveFailed });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Callout>{savedAt ? pageUi.pageSaved(formatWhen(savedAt)) : pageUi.pageDefault}</Callout>
      <Callout>{pageUi.pageNote}</Callout>

      {/* The result belongs with the sticky save button: Why Georgia is long
          enough that a notice below this bar would be off screen. */}
      <div className="sticky top-13 z-10 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-surface/95 px-3 py-2 shadow-sm backdrop-blur lg:top-0">
        <LocaleSwitch active={active} onChange={setActive} />
        <div className="flex flex-wrap items-center gap-2">
          <TranslateButton targets={targets} source={active} onApply={applyTranslation} />
          <Button
            variant="primary"
            icon={<Save className="size-3.5" />}
            busy={status.kind === "busy"}
            onClick={() => void onSave()}
          >
            {status.kind === "busy" ? pageUi.saving : pageUi.save}
          </Button>
        </div>
        {(status.kind === "ok" || status.kind === "error" || (dirty && status.kind !== "busy")) && (
          <div className="w-full" role={status.kind === "error" ? "alert" : "status"}>
            {status.kind === "error" ? (
              <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
                {status.text}
              </Callout>
            ) : dirty ? (
              <p className="text-[0.76rem] font-medium text-petrol/80">{pageUi.unsaved}</p>
            ) : status.kind === "ok" ? (
              <Callout tone="success" icon={<Check className="size-3.5" />}>
                {status.text}
              </Callout>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-5 rounded-lg border border-rule bg-surface p-4 sm:p-5">
        {layout.map((entry, at) => {
          switch (entry.kind) {
            case "heading":
              return (
                <div key={`h${at}`} className={cn(at > 0 && "mt-3 border-t border-rule pt-5")}>
                  <h3 className="text-[0.95rem] font-semibold text-petrol">{entry.label}</h3>
                  {entry.hint && <p className="mt-1 text-[0.72rem] text-petrol/70">{entry.hint}</p>}
                </div>
              );
            case "text":
              return (
                <TextArea
                  key={entry.key}
                  label={`${entry.label} · ${localeMeta[active].label}`}
                  rows={entry.rows}
                  required={active === sourceLocale}
                  value={textOf(entry.key)[active]}
                  onChange={(value) => update(entry.key, { ...textOf(entry.key), [active]: value })}
                />
              );
            case "list":
              return (
                <BlockList
                  key={entry.key}
                  entry={entry}
                  locale={active}
                  blocks={blocksOf(entry.key)}
                  onChange={(next) => {
                    setStatus((previous) => (previous.kind === "busy" ? previous : { kind: "idle" }));
                    setDraft((prev) => {
                      if (!prev) return prev;
                      const current = (prev as Record<string, unknown>)[entry.key] as LocalizedBlock[];
                      return { ...prev, [entry.key]: next(current) } as T;
                    });
                  }}
                />
              );
            case "image":
              return (
                <div key={entry.key} className="max-w-md">
                  <ImageUpload
                    label={entry.label}
                    aspect="wide"
                    value={(fields[entry.key] as string) || undefined}
                    onUploaded={(image) => update(entry.key, image.url)}
                    onClear={() => update(entry.key, "")}
                  />
                  {entry.hint && <p className="mt-1 text-[0.72rem] text-petrol/70">{entry.hint}</p>}
                </div>
              );
          }
        })}
      </div>

      <div>
        <Button variant="ghost" icon={<RotateCcw className="size-3.5" />} disabled={status.kind === "busy"} onClick={() => void onReset()}>
          {pageUi.reset}
        </Button>
      </div>
    </div>
  );
}

function BlockList<T>({
  entry,
  locale,
  blocks,
  onChange,
}: {
  entry: Extract<EditorEntry<T>, { kind: "list" }>;
  locale: Locale;
  blocks: LocalizedBlock[];
  onChange: (next: (blocks: LocalizedBlock[]) => LocalizedBlock[]) => void;
}) {
  const move = (from: number, to: number) =>
    onChange((list) => {
      if (to < 0 || to >= list.length) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  return (
    <div>
      <FieldLabel>{entry.label}</FieldLabel>
      {entry.hint && <p className="mt-0.5 text-[0.72rem] text-petrol/70">{entry.hint}</p>}
      <ol className="mt-1.5 flex flex-col gap-3">
        {blocks.map((block, index) => (
          <li key={index} className="rounded-md border border-rule bg-surface-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[0.72rem] font-semibold text-petrol/80 tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" icon={<ArrowUp className="size-3.5" />} onClick={() => move(index, index - 1)} disabled={index === 0} title={pageUi.moveUp} />
                <Button size="sm" variant="ghost" icon={<ArrowDown className="size-3.5" />} onClick={() => move(index, index + 1)} disabled={index === blocks.length - 1} title={pageUi.moveDown} />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 className="size-3.5" />}
                  // A required list keeps one row: emptied, the site would
                  // fall back to the repo's list anyway, silently.
                  disabled={!entry.optional && blocks.length === 1}
                  onClick={() => onChange((list) => list.filter((_, at) => at !== index))}
                  title={pageUi.removeItem}
                />
              </div>
            </div>
            <div className="mt-2 grid gap-2">
              <Field
                label={`${entry.itemTitle ?? pageUi.itemTitle} · ${localeMeta[locale].label}`}
                required={locale === sourceLocale}
                value={block.title[locale]}
                onChange={(value) =>
                  onChange((list) =>
                    list.map((row, at) =>
                      at === index ? { ...row, title: { ...row.title, [locale]: value } } : row,
                    ),
                  )
                }
              />
              <TextArea
                label={`${entry.itemBody ?? pageUi.itemBody} · ${localeMeta[locale].label}`}
                rows={2}
                value={block.body[locale]}
                onChange={(value) =>
                  onChange((list) =>
                    list.map((row, at) =>
                      at === index ? { ...row, body: { ...row.body, [locale]: value } } : row,
                    ),
                  )
                }
              />
            </div>
          </li>
        ))}
      </ol>
      {blocks.length < (entry.max ?? PAGE_LIMITS.maxBlocks) && (
        <Button
          size="sm"
          className="mt-2"
          icon={<Plus className="size-3.5" />}
          onClick={() => onChange((list) => [...list, { title: { ...EMPTY }, body: { ...EMPTY } }])}
        >
          {pageUi.addItem}
        </Button>
      )}
    </div>
  );
}
