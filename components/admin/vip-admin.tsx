"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  Link2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { readContactOnce } from "@/lib/firebase/contacts-admin";
import { deleteFile, readFileMetaOnce, uploadPdf } from "@/lib/firebase/pages-admin";
import {
  createVipAccess,
  readActiveVipAccessForContact,
  revokeVipAccess,
  setVipManager,
  watchVipAccess,
} from "@/lib/firebase/vip-access-admin";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import { dict, fill } from "@/lib/dictionary";
import { pdfProblem, type StoredFileMeta } from "@/lib/files";
import {
  locales,
  localeMeta,
  pick,
  type Locale,
} from "@/lib/i18n";
import { DEFAULT_VIP_PAGE, parseVipPage, type VipPageContent } from "@/lib/pages";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { vipAccessPath, type VipAccessDoc } from "@/lib/vip";
import { useAuth } from "./auth-provider";
import { VipNotify } from "./vip-notify";
import { watchBrokers } from "@/lib/firebase/brokers-admin";
import type { Broker } from "@/lib/brokers";
import { SelectField } from "./controls";
import { Field } from "./field";
import { PageEditor, type EditorEntry } from "./page-editor";
import { refreshSite } from "./refresh-site";
import {
  Badge,
  Button,
  ButtonLink,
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
  const [contactLinks, setContactLinks] = useState<VipAccessDoc[] | null>(contactId ? null : []);
  const [contactLookupError, setContactLookupError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [locale, setLocale] = useState<Locale | "">("");
  const [managerId, setManagerId] = useState("");
  const [brokers, setBrokers] = useState<Broker[]>([]);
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

  // Inactive brokers stay listed on links that already name them, but are
  // not offered for a new member.
  useEffect(() => watchBrokers(setBrokers, () => setBrokers([])), []);

  // A contact's name and language fill the form. The language only when the
  // contact has one: a guessed language here would be the silent default the
  // contact book refuses (AGENTS.md).
  useEffect(() => {
    if (!contactId) return;
    let live = true;
    void Promise.all([
      readContactOnce(contactId),
      readActiveVipAccessForContact(contactId),
    ]).then(([found, active]) => {
      if (!live) return;
      setContactLinks(active);
      if (!found) {
        setContactLookupError(vipUi.flowContactNotFound);
        return;
      }
      setContact(found);
      setName(found.name ?? "");
      if (found.locale) setLocale(found.locale);
    }).catch(() => {
      if (live) setContactLookupError(vipUi.flowContactFailed);
    });
    return () => {
      live = false;
    };
  }, [contactId]);

  async function onCreate() {
    if (!user) return;
    if (contactId && (!contact || !contactLinks || contactLookupError)) return;
    if (!locale) {
      setFormError(vipUi.languageRequired);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      // The focused request flow checked this already, but the contact row
      // also opens this form directly, and another broker can create a link
      // between that check and this click.
      if (contactId) {
        const active = await readActiveVipAccessForContact(contactId);
        if (active.length) {
          setContactLinks(active);
          return;
        }
      }
      const id = await createVipAccess(
        { locale, recipientName: name.trim(), contactId: contact?.id ?? null, managerId: managerId || null },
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
        {contactLookupError && (
          <Callout tone="danger" className="mt-3">{contactLookupError}</Callout>
        )}
        {contactId && contactLookupError && (
          <ButtonLink href="/admin/contacts" size="sm" className="mt-2">{vipUi.flowContacts}</ButtonLink>
        )}
        {contactLinks && contactLinks.length > 0 && (
          <>
            <Callout tone={contactLinks.length > 1 ? "danger" : "success"} className="mt-3">
              {contactLinks.length > 1 ? vipUi.flowSeveralLinks : vipUi.flowExistingLink}
            </Callout>
            {contactLinks.map((link) => (
              <CreatedLink
                key={link.id}
                created={{ id: link.id, locale: link.locale, name: link.recipientName }}
                phone={contact?.phone ?? null}
                description={vipUi.flowExistingLink}
              />
            ))}
          </>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end">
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
          <SelectField
            label="პირადი მენეჯერი"
            value={managerId}
            choices={managerChoices(brokers.filter((b) => b.active))}
            onChange={setManagerId}
            disabled={busy}
          />
          <Button
            variant="primary"
            icon={<Plus className="size-3.5" />}
            busy={busy}
            disabled={busy || Boolean(created) || Boolean(contactId && (!contact || !contactLinks || contactLinks.length > 0 || contactLookupError))}
            onClick={() => void onCreate()}
          >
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

      {rows && <VipNotify links={rows} />}

      {error ? (
        <EmptyState text={error} />
      ) : rows === null ? null : rows.length === 0 ? (
        <EmptyState text={vipUi.empty} />
      ) : (
        <TableFrame>
          <Table minWidth="50rem">
            <thead>
              <tr>
                <Th>{vipUi.colName}</Th>
                <Th className="w-16">{vipUi.colLanguage}</Th>
                <Th className="w-40">მენეჯერი</Th>
                <Th className="w-32">{vipUi.colCreated}</Th>
                <Th className="w-40">{vipUi.colViews}</Th>
                <Th className="w-44 text-right">{vipUi.colStatus}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <LinkRow key={row.id} row={row} brokers={brokers} />
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

/** No manager is a choice too: the member then writes to the office as before. */
function managerChoices(brokers: Broker[]) {
  return [{ value: "", label: "არ არის არჩეული" }, ...brokers.map((b) => ({ value: b.id, label: pick(b.name, "ka") || b.id }))];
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
  description = vipUi.created,
}: {
  created: { id: string; locale: Locale; name: string };
  phone: string | null;
  description?: string;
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
      <p className="text-[0.78rem] font-medium text-petrol">{description}</p>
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

function LinkRow({ row, brokers }: { row: VipAccessDoc; brokers: Broker[] }) {
  const url = linkUrl(row.locale, row.id);
  const revoked = Boolean(row.revokedAt);
  const [saving, setSaving] = useState(false), [saveFailed, setSaveFailed] = useState(false);
  const manager = brokers.find((b) => b.id === row.managerId);
  return (
    <tr className={cn(ROW, revoked && "opacity-60")}>
      <Td>
        <p className="font-medium text-petrol">{row.recipientName || vipUi.noName}</p>
        <p className="mt-0.5 font-mono text-[0.7rem] text-petrol/70">{row.id}</p>
      </Td>
      <Td>{localeLabel(row.locale)}</Td>
      <Td>
        {revoked ? (
          <span className="text-[0.76rem] text-petrol/80">{manager ? pick(manager.name, "ka") : "-"}</span>
        ) : (
          <>
            <select
              aria-label={`${row.recipientName || vipUi.noName}: პირადი მენეჯერი`}
              value={row.managerId ?? ""}
              disabled={saving}
              onChange={(event) => {
                setSaving(true); setSaveFailed(false);
                void setVipManager(row.id, event.target.value || null).catch(() => setSaveFailed(true)).finally(() => setSaving(false));
              }}
              className="h-7 w-full rounded-md border border-rule bg-surface px-1.5 text-[0.76rem] text-petrol disabled:opacity-60"
            >
              {managerChoices(brokers.filter((b) => b.active || b.id === row.managerId)).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
            </select>
            {saveFailed && <p className="mt-1 text-[0.7rem] text-danger">ვერ შეინახა</p>}
          </>
        )}
      </Td>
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

/** The page top to bottom, in the order a visitor reads it. */
const LAYOUT: EditorEntry<VipPageContent>[] = [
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

function PageTab() {
  return <PageEditor id="vip" parse={parseVipPage} defaults={DEFAULT_VIP_PAGE} layout={LAYOUT} />;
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
