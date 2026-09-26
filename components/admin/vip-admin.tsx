"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  Link2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { readContactOnce } from "@/lib/firebase/contacts-admin";
import {
  deleteFile,
  readFileMetaOnce,
  readVipPageOnce,
  resetVipPage,
  saveVipPage,
  uploadPdf,
} from "@/lib/firebase/pages-admin";
import {
  createVipAccess,
  revokeVipAccess,
  watchVipAccess,
} from "@/lib/firebase/vip-access-admin";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import { dict, fill } from "@/lib/dictionary";
import { pdfProblem, type StoredFileMeta } from "@/lib/files";
import {
  locales,
  localeMeta,
  pick,
  sourceLocale,
  type Locale,
  type Localized,
} from "@/lib/i18n";
import {
  DEFAULT_VIP_PAGE,
  type LocalizedBlock,
  type VipPageContent,
} from "@/lib/pages";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { vipAccessPath, type VipAccessDoc } from "@/lib/vip";
import { useAuth } from "./auth-provider";
import { LocaleSwitch, SelectField } from "./controls";
import { Field, FieldLabel, FIELD_SHELL } from "./field";
import { refreshSite } from "./refresh-site";
import { TranslateButton } from "./translate-button";
import {
  Badge,
  Button,
  Callout,
  Chip,
  EmptyState,
  ROW,
  Segmented,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import { formatAgo, formatWhen, localeLabel, vipUi } from "./copy";

type Tab = "links" | "page" | "bank";

/**
 * /admin/vip: everything about the VIP tier that is a business decision and
 * not code (2026-09-27) - who holds a link, what the page says, and the
 * bank-details sheet members pay by.
 *
 * Which projects are VIP is not here: that is a switch on the project itself,
 * in the project editor, because it belongs to the project.
 */
export function VipAdmin({ contactId }: { contactId: string | null }) {
  // Opened from a contact row, the screen is there to make that person a link.
  const [tab, setTab] = useState<Tab>("links");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label={vipUi.title}>
          <Chip active={tab === "links"} onClick={() => setTab("links")} label={vipUi.tabLinks} />
          <Chip active={tab === "page"} onClick={() => setTab("page")} label={vipUi.tabPage} />
          <Chip active={tab === "bank"} onClick={() => setTab("bank")} label={vipUi.tabBank} />
        </Segmented>
        <a
          href="/ka/vip"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[0.76rem] text-petrol/80 hover:text-petrol hover:underline"
        >
          <ExternalLink className="size-3.5" />
          {vipUi.openPublic}
        </a>
      </div>

      {tab === "links" && <LinksTab contactId={contactId} />}
      {tab === "page" && <PageTab />}
      {tab === "bank" && <BankTab />}
    </div>
  );
}

/* --------------------------------- links --------------------------------- */

function LinksTab({ contactId }: { contactId: string | null }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<VipAccessDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [contact, setContact] = useState<ContactRecord | null>(null);
  const [name, setName] = useState("");
  const [locale, setLocale] = useState<Locale | "">("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; locale: Locale; name: string } | null>(
    null,
  );

  useEffect(
    () =>
      watchVipAccess(
        (next) => {
          setRows(next);
          setError(null);
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  // A contact's name and language fill the form. The language only when the
  // contact has one: a guessed language here would be the silent default the
  // contact book refuses (AGENTS.md).
  useEffect(() => {
    if (!contactId) return;
    let live = true;
    void readContactOnce(contactId).then((found) => {
      if (!live || !found) return;
      setContact(found);
      setName(found.name ?? "");
      if (found.locale) setLocale(found.locale);
    });
    return () => {
      live = false;
    };
  }, [contactId]);

  async function onCreate() {
    if (!user) return;
    if (!locale) {
      setFormError(vipUi.languageRequired);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const id = await createVipAccess(
        { locale, recipientName: name.trim(), contactId: contact?.id ?? null },
        user.uid,
      );
      setCreated({ id, locale, name: name.trim() });
    } catch {
      setFormError(vipUi.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  const choices = [
    { value: "", label: vipUi.languagePick },
    ...locales.map((code) => ({ value: code, label: localeMeta[code].endonym })),
  ];

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[0.9rem] font-semibold text-petrol">
          <Link2 className="size-4 text-brand-700" />
          {vipUi.newLink}
        </h2>
        <p className="mt-1 max-w-2xl text-[0.76rem] leading-relaxed text-petrol/80">
          {vipUi.newLinkHint}
        </p>
        {contact && (
          <p className="mt-2 text-[0.76rem] text-petrol/80">
            <Badge>{vipUi.fromContact(contact.name ?? contact.phone ?? contact.email ?? "")}</Badge>
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
          <Field
            label={vipUi.recipient}
            value={name}
            onChange={setName}
            disabled={busy}
          />
          <SelectField
            label={vipUi.language}
            value={locale}
            choices={choices}
            onChange={(value) => setLocale(value as Locale | "")}
            disabled={busy}
          />
          <Button variant="primary" icon={<Plus className="size-3.5" />} busy={busy} onClick={() => void onCreate()}>
            {vipUi.create}
          </Button>
        </div>
        <p className="mt-1.5 text-[0.72rem] leading-snug text-petrol/70">
          {fill(vipUi.recipientHint, { name: name.trim() || "…" })}
        </p>
        {formError && (
          <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />} className="mt-3">
            {formError}
          </Callout>
        )}

        {created && <CreatedLink created={created} phone={contact?.phone ?? null} />}
      </section>

      {error ? (
        <EmptyState text={error} />
      ) : rows === null ? null : rows.length === 0 ? (
        <EmptyState text={vipUi.empty} />
      ) : (
        <TableFrame>
          <Table minWidth="40rem">
            <thead>
              <tr>
                <Th>{vipUi.colName}</Th>
                <Th className="w-16">{vipUi.colLanguage}</Th>
                <Th className="w-32">{vipUi.colCreated}</Th>
                <Th className="w-40">{vipUi.colViews}</Th>
                <Th className="w-44 text-right">{vipUi.colStatus}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <LinkRow key={row.id} row={row} />
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

function linkUrl(locale: Locale, id: string) {
  return `${site.url}${vipAccessPath(locale, id)}`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="sm"
      icon={copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
    >
      {copied ? vipUi.copied : vipUi.copy}
    </Button>
  );
}

/** Straight after creating: the link, and the two ways it leaves the office. */
function CreatedLink({
  created,
  phone,
}: {
  created: { id: string; locale: Locale; name: string };
  phone: string | null;
}) {
  const url = linkUrl(created.locale, created.id);
  const message = fill(pick(dict.vip.invite, created.locale), {
    name: created.name ? `, ${created.name}` : "",
    link: url,
  });
  // With the contact's number the message opens in their chat; without it,
  // WhatsApp asks whom to send it to.
  const whatsapp = phone
    ? contactWhatsappHref(phone, message)
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <div className="mt-4 rounded-md border border-[#15803d]/30 bg-[#15803d]/[0.06] p-3">
      <p className="text-[0.78rem] font-medium text-petrol">{vipUi.created}</p>
      <p className="mt-1 font-mono text-[0.78rem] break-all text-petrol/90">{url}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <CopyButton text={url} />
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 text-[0.75rem] text-petrol/85 hover:text-petrol"
        >
          <WhatsAppIcon className="size-3.5 text-brand-700" />
          {vipUi.whatsapp}
        </a>
      </div>
    </div>
  );
}

function LinkRow({ row }: { row: VipAccessDoc }) {
  const url = linkUrl(row.locale, row.id);
  const revoked = Boolean(row.revokedAt);
  return (
    <tr className={cn(ROW, revoked && "opacity-60")}>
      <Td>
        <p className="font-medium text-petrol">{row.recipientName || vipUi.noName}</p>
        <p className="mt-0.5 font-mono text-[0.7rem] text-petrol/70">{row.id}</p>
      </Td>
      <Td>{localeLabel(row.locale)}</Td>
      <Td className="text-[0.76rem] whitespace-nowrap text-petrol/80 tabular-nums">
        {row.createdAt ? formatWhen(new Date(row.createdAt)) : ""}
      </Td>
      <Td className="text-[0.76rem] text-petrol/80">
        {row.viewCount > 0 ? (
          <>
            <p className="tabular-nums">{vipUi.views(row.viewCount)}</p>
            {row.lastViewedAt && (
              <p className="text-[0.7rem] text-petrol/70">{formatAgo(new Date(row.lastViewedAt))}</p>
            )}
          </>
        ) : (
          vipUi.notOpened
        )}
      </Td>
      <Td>
        <div className="flex items-center justify-end gap-1.5">
          {revoked ? (
            <Badge>{vipUi.revoked}</Badge>
          ) : (
            <>
              <CopyButton text={url} />
              <a
                // `?preview`, so the broker's own look is not counted as a view.
                href={`${vipAccessPath(row.locale, row.id)}?preview`}
                target="_blank"
                rel="noopener noreferrer"
                title={vipUi.open}
                className="inline-flex size-7 items-center justify-center rounded-md border border-rule text-petrol/80 hover:text-petrol"
              >
                <ExternalLink className="size-3.5" />
              </a>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (confirm(vipUi.revokeConfirm)) void revokeVipAccess(row.id);
                }}
              >
                {vipUi.revoke}
              </Button>
            </>
          )}
        </div>
      </Td>
    </tr>
  );
}

/* ---------------------------------- page --------------------------------- */

type TextKey =
  | "eyebrow"
  | "title"
  | "lead"
  | "collectionTitle"
  | "collectionLead"
  | "accessTitle"
  | "accessLead";

type ListKey = "benefits" | "steps";

/** The page top to bottom, in the order a visitor reads it. */
const LAYOUT: (
  | { kind: "text"; key: TextKey; label: string; rows: number }
  | { kind: "list"; key: ListKey; label: string }
)[] = [
  { kind: "text", key: "eyebrow", label: vipUi.fieldEyebrow, rows: 1 },
  { kind: "text", key: "title", label: vipUi.fieldTitle, rows: 2 },
  { kind: "text", key: "lead", label: vipUi.fieldLead, rows: 4 },
  { kind: "list", key: "benefits", label: vipUi.fieldBenefits },
  { kind: "text", key: "collectionTitle", label: vipUi.fieldCollectionTitle, rows: 1 },
  { kind: "text", key: "collectionLead", label: vipUi.fieldCollectionLead, rows: 3 },
  { kind: "text", key: "accessTitle", label: vipUi.fieldAccessTitle, rows: 1 },
  { kind: "text", key: "accessLead", label: vipUi.fieldAccessLead, rows: 3 },
  { kind: "list", key: "steps", label: vipUi.fieldSteps },
];

const EMPTY: Localized = { az: "", tr: "", en: "", ka: "", ru: "" };

function TextArea({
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

function PageTab() {
  const { user } = useAuth();
  const [draft, setDraft] = useState<VipPageContent | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [active, setActive] = useState<Locale>(sourceLocale);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string }
  >({ kind: "idle" });

  useEffect(() => {
    void readVipPageOnce().then((record) => {
      setDraft(record.content);
      setSavedAt(record.updatedAt);
    });
  }, []);

  const targets = useMemo(() => {
    if (!draft) return [];
    const out: { id: string; value: Localized }[] = [];
    for (const entry of LAYOUT) {
      if (entry.kind === "text") out.push({ id: entry.key, value: draft[entry.key] });
      else
        draft[entry.key].forEach((block, index) => {
          out.push({ id: `${entry.key}.${index}.title`, value: block.title });
          out.push({ id: `${entry.key}.${index}.body`, value: block.body });
        });
    }
    return out;
  }, [draft]);

  if (!draft) return null;

  const setText = (key: TextKey, value: string) =>
    setDraft((prev) => (prev ? { ...prev, [key]: { ...prev[key], [active]: value } } : prev));

  const setBlocks = (key: ListKey, next: (blocks: LocalizedBlock[]) => LocalizedBlock[]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: next(prev[key]) } : prev));

  function applyTranslation(filled: { id: string; locale: Locale; text: string }[]) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: VipPageContent = structuredClone(prev);
      for (const { id, locale, text } of filled) {
        const [key, index, part] = id.split(".");
        if (index === undefined) {
          (next[key as TextKey] as Localized)[locale] = text;
        } else {
          const block = next[key as ListKey][Number(index)];
          if (block) block[part as "title" | "body"][locale] = text;
        }
      }
      return next;
    });
  }

  async function onSave() {
    if (!draft || !user) return;
    const missing =
      LAYOUT.some((entry) => entry.kind === "text" && !draft[entry.key][sourceLocale].trim()) ||
      [...draft.benefits, ...draft.steps].some((block) => !block.title[sourceLocale].trim());
    if (missing) {
      setStatus({ kind: "error", text: vipUi.missingSource });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await saveVipPage(draft, user.uid);
      const refreshed = await refreshSite(user);
      setSavedAt(new Date());
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? vipUi.savedLive : vipUi.savedDelayed });
    } catch {
      setStatus({ kind: "error", text: vipUi.saveFailed });
    }
  }

  async function onReset() {
    if (!user || !confirm(vipUi.resetConfirm)) return;
    setStatus({ kind: "busy" });
    try {
      await resetVipPage();
      await refreshSite(user);
      setDraft(structuredClone(DEFAULT_VIP_PAGE));
      setSavedAt(null);
      setStatus({ kind: "ok", text: vipUi.savedLive });
    } catch {
      setStatus({ kind: "error", text: vipUi.saveFailed });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Callout>{savedAt ? vipUi.pageSaved(formatWhen(savedAt)) : vipUi.pageDefault}</Callout>
      <Callout>{vipUi.pageNote}</Callout>

      {/* Sticky, so the language and the save are where the broker's hand is
          however far down the page they have scrolled. */}
      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2/95 px-1 py-2 backdrop-blur">
        <LocaleSwitch active={active} onChange={setActive} />
        <div className="flex flex-wrap items-center gap-2">
          <TranslateButton targets={targets} source={active} onApply={applyTranslation} />
          <Button
            variant="primary"
            icon={<Save className="size-3.5" />}
            busy={status.kind === "busy"}
            onClick={() => void onSave()}
          >
            {status.kind === "busy" ? vipUi.saving : vipUi.save}
          </Button>
        </div>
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

      <div className="flex flex-col gap-5 rounded-lg border border-rule bg-surface p-4 sm:p-5">
        {LAYOUT.map((entry) =>
          entry.kind === "text" ? (
            <TextArea
              key={entry.key}
              label={`${entry.label} · ${localeMeta[active].label}`}
              rows={entry.rows}
              required={active === sourceLocale}
              value={draft[entry.key][active]}
              onChange={(value) => setText(entry.key, value)}
            />
          ) : (
            <BlockList
              key={entry.key}
              label={entry.label}
              locale={active}
              blocks={draft[entry.key]}
              onChange={(next) => setBlocks(entry.key, next)}
            />
          ),
        )}
      </div>

      <div>
        <Button variant="ghost" icon={<RotateCcw className="size-3.5" />} onClick={() => void onReset()}>
          {vipUi.reset}
        </Button>
      </div>
    </div>
  );
}

function BlockList({
  label,
  locale,
  blocks,
  onChange,
}: {
  label: string;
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
      <FieldLabel>{label}</FieldLabel>
      <ol className="mt-1.5 flex flex-col gap-3">
        {blocks.map((block, index) => (
          <li key={index} className="rounded-md border border-rule bg-surface-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[0.72rem] font-semibold text-petrol/80 tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" icon={<ArrowUp className="size-3.5" />} onClick={() => move(index, index - 1)} disabled={index === 0} title={vipUi.moveUp} />
                <Button size="sm" variant="ghost" icon={<ArrowDown className="size-3.5" />} onClick={() => move(index, index + 1)} disabled={index === blocks.length - 1} title={vipUi.moveDown} />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 className="size-3.5" />}
                  disabled={blocks.length === 1}
                  onClick={() => onChange((list) => list.filter((_, at) => at !== index))}
                  title={vipUi.removeItem}
                />
              </div>
            </div>
            <div className="mt-2 grid gap-2">
              <Field
                label={`${vipUi.itemTitle} · ${localeMeta[locale].label}`}
                required={locale === sourceLocale}
                value={block.title[locale]}
                onChange={(value) =>
                  onChange((list) =>
                    list.map((entry, at) =>
                      at === index ? { ...entry, title: { ...entry.title, [locale]: value } } : entry,
                    ),
                  )
                }
              />
              <TextArea
                label={`${vipUi.itemBody} · ${localeMeta[locale].label}`}
                rows={2}
                value={block.body[locale]}
                onChange={(value) =>
                  onChange((list) =>
                    list.map((entry, at) =>
                      at === index ? { ...entry, body: { ...entry.body, [locale]: value } } : entry,
                    ),
                  )
                }
              />
            </div>
          </li>
        ))}
      </ol>
      {blocks.length < 8 && (
        <Button
          size="sm"
          className="mt-2"
          icon={<Plus className="size-3.5" />}
          onClick={() => onChange((list) => [...list, { title: { ...EMPTY }, body: { ...EMPTY } }])}
        >
          {vipUi.addItem}
        </Button>
      )}
    </div>
  );
}

/* ---------------------------------- bank --------------------------------- */

/**
 * A file download, so a plain `<a download>` and never `<Link>`, which would
 * try a client-side navigation to a route that answers with a PDF.
 */
const BANK_PDF_HREF = "/api/files/bank-details";

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function BankTab() {
  const { user } = useAuth();
  const [meta, setMeta] = useState<StoredFileMeta | null | undefined>(undefined);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok" } | { kind: "error"; text: string }
  >({ kind: "idle" });

  const load = () => void readFileMetaOnce("bank-details").then(setMeta);
  useEffect(load, []);

  async function onPick(file: File | undefined) {
    if (!file || !user) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const problem = pdfProblem(bytes);
    if (problem) {
      setStatus({ kind: "error", text: vipUi.bankErrors[problem] });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await uploadPdf("bank-details", { name: file.name, bytes }, user.uid);
      await refreshSite(user);
      setStatus({ kind: "ok" });
      load();
    } catch {
      setStatus({ kind: "error", text: vipUi.saveFailed });
    }
  }

  async function onDelete() {
    if (!user || !confirm(vipUi.bankDeleteConfirm)) return;
    setStatus({ kind: "busy" });
    try {
      await deleteFile("bank-details");
      await refreshSite(user);
      setStatus({ kind: "idle" });
      load();
    } catch {
      setStatus({ kind: "error", text: vipUi.saveFailed });
    }
  }

  if (meta === undefined) return null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <p className="text-[0.83rem] text-petrol">
        {meta ? vipUi.bankCurrent(meta.name || "PDF", formatSize(meta.size)) : vipUi.bankNone}
      </p>
      <p className="text-[0.74rem] leading-relaxed text-petrol/80">{vipUi.bankHint}</p>

      <div className="flex flex-wrap items-center gap-2">
        <label
          className={cn(
            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3 text-[0.78rem] font-medium text-on-brand hover:bg-brand-700",
            status.kind === "busy" && "pointer-events-none opacity-60",
          )}
        >
          <Upload className="size-3.5" />
          {status.kind === "busy" ? vipUi.bankUploading : meta ? vipUi.bankReplace : vipUi.bankUpload}
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(event) => {
              void onPick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {meta && (
          <>
            <a
              href={BANK_PDF_HREF}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule px-3 text-[0.78rem] text-petrol/85 hover:text-petrol"
            >
              <FileDown className="size-3.5" />
              {vipUi.bankDownload}
            </a>
            <Button variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => void onDelete()}>
              {vipUi.bankDelete}
            </Button>
          </>
        )}
      </div>

      {status.kind === "ok" && (
        <Callout tone="success" icon={<Check className="size-3.5" />}>
          {vipUi.bankUploaded}
        </Callout>
      )}
      {status.kind === "error" && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {status.text}
        </Callout>
      )}
    </section>
  );
}
