"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import {
  hasIdentity,
  isEmailish,
  isPhoneish,
  normalizeEmail,
  normalizePhone,
  type ContactRecord,
} from "@/lib/contacts";
import {
  addContact,
  findContactForLead,
  readContactOnce,
} from "@/lib/firebase/contacts-admin";
import { readLeadOnce, setLeadStatus, type LeadRow } from "@/lib/firebase/leads-admin";
import { readActiveVipAccessForContact } from "@/lib/firebase/vip-access-admin";
import { isLocale } from "@/lib/i18n";
import type { LeadStatus } from "@/lib/leads";
import { site } from "@/lib/site";
import { vipAccessPath, type VipAccessDoc } from "@/lib/vip";
import { useAuth } from "./auth-provider";
import { formatWhen, PREFERRED_CHANNEL_LABELS, vipUi } from "./copy";
import { StatusSelect } from "./status-select";
import { Badge, Button, ButtonLink, Callout } from "./ui";

/**
 * A request-specific route, rather than another tab in the generic VIP editor.
 * It deliberately does not create or send access on arrival: a visitor's
 * "paid" selection is not a bank receipt, and a link opens the whole current
 * VIP collection. The broker verifies the person and chooses each next step.
 */
export function VipLeadFlow({ leadId }: { leadId: string }) {
  const { user } = useAuth();
  const [lead, setLead] = useState<LeadRow | null | undefined>(undefined);
  const [leadError, setLeadError] = useState(false);
  const [contact, setContact] = useState<ContactRecord | null | undefined>(undefined);
  const [contactError, setContactError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [links, setLinks] = useState<VipAccessDoc[] | null>(null);
  const [linkError, setLinkError] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [lookupVersion, setLookupVersion] = useState(0);

  useEffect(() => {
    let live = true;
    void readLeadOnce(leadId)
      .then((row) => {
        if (live) setLead(row);
      })
      .catch(() => {
        if (live) setLeadError(true);
      });
    return () => { live = false; };
  }, [leadId]);

  const email = lead && isEmailish(normalizeEmail(lead.email ?? ""))
    ? normalizeEmail(lead.email ?? "")
    : null;
  const phone = lead && isPhoneish(lead.phone ?? "")
    ? normalizePhone(lead.phone ?? "")
    : null;
  const resolvedLeadId = lead?.id;
  const placement = lead?.placement;

  useEffect(() => {
    if (!resolvedLeadId || (placement !== "vip_request" && placement !== "vip_paid")) return;
    let live = true;
    void findContactForLead({ leadId: resolvedLeadId, email, phone })
      .then((found) => {
        if (live) setContact(found);
      })
      .catch((error: unknown) => {
        if (live) setContactError(
          error instanceof Error && error.message === "CONTACT_IDENTITY_CONFLICT"
            ? vipUi.flowContactConflict
            : vipUi.flowContactFailed,
        );
      });
    return () => { live = false; };
  }, [resolvedLeadId, placement, email, phone, lookupVersion]);

  useEffect(() => {
    if (!contact) return;
    let live = true;
    void readActiveVipAccessForContact(contact.id)
      .then((found) => {
        if (live) setLinks(found);
      })
      .catch(() => {
        if (live) setLinkError(true);
      });
    return () => { live = false; };
  }, [contact]);

  async function addToContacts() {
    if (!lead || !user || !hasIdentity({ email, phone })) return;
    setAdding(true);
    setContactError(null);
    try {
      // Recheck just before writing, since another broker may have filed the
      // same person while this screen was open.
      const existing = await findContactForLead({ leadId: lead.id, email, phone });
      if (existing) {
        setContact(existing);
        return;
      }
      const id = await addContact({
        email,
        phone,
        name: lead.contactName,
        locale: isLocale(lead.locale) ? lead.locale : null,
        source: "site_form",
        leadId: lead.id,
        consent: lead.consent,
        note: lead.placement === "vip_paid" ? "VIP: გადახდა მითითებულია" : "VIP: წვდომის მოთხოვნა",
      }, user.uid);
      const created = await readContactOnce(id);
      if (!created) throw new Error("Contact was not readable after creation");
      setContact(created);
    } catch (error) {
      setContactError(
        error instanceof Error && error.message === "CONTACT_IDENTITY_CONFLICT"
          ? vipUi.flowContactConflict
          : vipUi.flowContactFailed,
      );
    } finally {
      setAdding(false);
    }
  }

  async function changeStatus(status: LeadStatus) {
    if (!lead) return;
    setStatusBusy(true);
    setStatusError(false);
    try {
      await setLeadStatus(lead.id, status);
      setLead({ ...lead, status });
    } catch {
      setStatusError(true);
    } finally {
      setStatusBusy(false);
    }
  }

  async function copyLink(id: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
    } catch {
      setCopied(null);
    }
  }

  if (leadError || lead === null || (lead && lead.placement !== "vip_request" && lead.placement !== "vip_paid")) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Callout tone="danger" icon={<AlertTriangle className="size-4" />}>
          {leadError ? vipUi.flowLoadFailed : lead === null ? vipUi.flowMissing : vipUi.flowNotVip}
        </Callout>
        <ButtonLink href="/admin">{vipUi.flowBack}</ButtonLink>
      </div>
    );
  }
  if (!lead) return <p className="text-sm text-petrol/70">იტვირთება…</p>;

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <ButtonLink href="/admin" variant="ghost" className="self-start">{vipUi.flowBack}</ButtonLink>

      <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[0.95rem] font-semibold text-petrol">{vipUi.flowStepRequest}</h2>
            <p className="mt-1 text-[0.75rem] text-petrol/70">{formatWhen(lead.createdAt)}</p>
          </div>
          <div className="w-44">
            <p className="mb-1 text-[0.72rem] text-petrol/70">{vipUi.flowStatus}</p>
            <StatusSelect value={lead.status} busy={statusBusy} onChange={(next) => void changeStatus(next)} />
          </div>
        </div>
        <Callout tone={lead.placement === "vip_paid" ? "danger" : "info"} className="mt-4">
          {lead.placement === "vip_paid" ? vipUi.flowPaid : vipUi.flowRequest}
        </Callout>
        {statusError && <Callout tone="danger" className="mt-2">{vipUi.flowStatusFailed}</Callout>}
        <dl className="mt-4 grid gap-x-4 gap-y-3 text-[0.78rem] sm:grid-cols-2">
          <Detail label={vipUi.flowName} value={lead.contactName} />
          <Detail label={vipUi.flowPhone} value={lead.phone} />
          <Detail label={vipUi.flowEmail} value={lead.email} />
          <Detail label={vipUi.flowChannel} value={lead.preferredChannel ? PREFERRED_CHANNEL_LABELS[lead.preferredChannel] : null} />
          {lead.message && <Detail label={vipUi.flowMessage} value={lead.message} wide />}
        </dl>
      </section>

      <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <h2 className="text-[0.95rem] font-semibold text-petrol">{vipUi.flowStepContact}</h2>
        {contactError ? (
          <div className="mt-3 flex flex-col items-start gap-2">
            <Callout tone="danger">{contactError}</Callout>
            <Button size="sm" onClick={() => { setContactError(null); setContact(undefined); setLookupVersion((value) => value + 1); }}>
              {vipUi.flowRetry}
            </Button>
            <ButtonLink href="/admin/contacts" size="sm">{vipUi.flowContacts}</ButtonLink>
          </div>
        ) : contact === undefined ? (
          <p className="mt-3 text-[0.78rem] text-petrol/70">იტვირთება…</p>
        ) : contact ? (
          <div className="mt-3 flex flex-col items-start gap-2">
            <Badge tone="positive" dot>{vipUi.flowContactFound}</Badge>
            <p className="text-[0.78rem] text-petrol/80">{vipUi.flowContactVerify}</p>
            <p className="break-all text-[0.78rem] text-petrol/80">
              {contact.name ?? contact.email ?? contact.phone}
              {contact.phone ? ` · ${contact.phone}` : ""}
            </p>
            <ButtonLink href="/admin/contacts" size="sm">{vipUi.flowContacts}</ButtonLink>
          </div>
        ) : hasIdentity({ email, phone }) ? (
          <div className="mt-3 flex flex-col items-start gap-3">
            <p className="text-[0.78rem] text-petrol/80">{vipUi.flowContactMissing}</p>
            <Button onClick={() => void addToContacts()} busy={adding} disabled={adding || !user}>
              {vipUi.flowAddContact}
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col items-start gap-3">
            <Callout tone="info">{vipUi.flowContactInvalid}</Callout>
            <ButtonLink href="/admin/contacts" size="sm">{vipUi.flowContacts}</ButtonLink>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <h2 className="text-[0.95rem] font-semibold text-petrol">{vipUi.flowStepLink}</h2>
        {!contact || contactError ? (
          <p className="mt-2 text-[0.78rem] text-petrol/70">{vipUi.flowContactRequired}</p>
        ) : linkError ? (
          <Callout tone="danger" className="mt-3">{vipUi.flowLinkLoadFailed}</Callout>
        ) : links === null ? (
          <p className="mt-2 text-[0.78rem] text-petrol/70">იტვირთება…</p>
        ) : links.length > 0 ? (
          <div className="mt-3 flex flex-col gap-3">
            <Callout tone={links.length > 1 ? "danger" : "success"}>
              {links.length > 1 ? vipUi.flowSeveralLinks : vipUi.flowExistingLink}
            </Callout>
            {links.map((link) => {
              const url = `${site.url}${vipAccessPath(link.locale, link.id)}`;
              return (
                <div key={link.id} className="flex flex-wrap items-center gap-2 rounded-md border border-rule p-2">
                  <span className="min-w-0 flex-1 break-all font-mono text-[0.76rem] text-petrol/85">{url}</span>
                  <Button size="sm" icon={copied === link.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} onClick={() => void copyLink(link.id, url)}>
                    {copied === link.id ? vipUi.copied : vipUi.copy}
                  </Button>
                </div>
              );
            })}
            <ButtonLink href="/admin/vip" size="sm" className="self-start">{vipUi.flowManageLinks}</ButtonLink>
          </div>
        ) : (
          <div className="mt-3 flex flex-col items-start gap-3">
            <p className="max-w-2xl text-[0.78rem] leading-relaxed text-petrol/80">{vipUi.flowLinkHint}</p>
            <ButtonLink href={`/admin/vip?contact=${encodeURIComponent(contact.id)}`} variant="primary">
              {vipUi.flowMakeLink}
            </ButtonLink>
          </div>
        )}
      </section>
    </div>
  );
}

function Detail({ label, value, wide = false }: { label: string; value: string | null; wide?: boolean }) {
  if (!value) return null;
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-petrol/70">{label}</dt>
      <dd className="mt-0.5 break-words font-medium text-petrol">{value}</dd>
    </div>
  );
}
