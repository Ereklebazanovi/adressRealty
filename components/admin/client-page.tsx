"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Crown, ExternalLink, Link2, ListChecks, Mail, Send } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { readContactOnce } from "@/lib/firebase/contacts-admin";
import { readLeadOnce, type LeadRow } from "@/lib/firebase/leads-admin";
import { readOffersTo } from "@/lib/firebase/offers-admin";
import { watchSelections } from "@/lib/firebase/selections-admin";
import { createVipAccess, revokeVipAccess, setVipManager, watchVipAccessForContact } from "@/lib/firebase/vip-access-admin";
import { watchBrokers } from "@/lib/firebase/brokers-admin";
import type { Broker } from "@/lib/brokers";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import type { Project } from "@/lib/data";
import { dict, fill } from "@/lib/dictionary";
import { locales, localeMeta, localeUrl, pick, type Locale } from "@/lib/i18n";
import { composeWhatsappOffer } from "@/lib/offer-whatsapp";
import type { SelectionDoc } from "@/lib/selections";
import { site } from "@/lib/site";
import { vipAccessPath, type VipAccessDoc } from "@/lib/vip";
import { useAuth } from "./auth-provider";
import { SelectField } from "./controls";
import { formatAgo, formatWhen, localeLabel, placementLabel } from "./copy";
import { Badge, Button, ButtonLink, Callout, EmptyState } from "./ui";

/**
 * One client, everything the office does for them in one place (the user,
 * 2026-10-19). Offers, selections and VIP links each lived on their own screen
 * and knew nothing of each other: a VIP project could not be sent from the
 * offer screen, and a VIP link was made in a second place beside selections.
 *
 * Kept deliberately small: who the person is, three actions, and what has
 * happened. The menu screens stay as lists and for group sends.
 *
 * A WhatsApp message is not recorded: the office presses send inside
 * WhatsApp, which the panel cannot see. Emails, selections and VIP links are.
 */
type Action = "send" | "vip" | null;

export function ClientPage({ id, projects }: { id: string; projects: Project[] }) {
  const { user } = useAuth();
  const [contact, setContact] = useState<ContactRecord | null | undefined>(undefined);
  const [links, setLinks] = useState<VipAccessDoc[]>([]);
  const [selections, setSelections] = useState<SelectionDoc[]>([]);
  const [lead, setLead] = useState<LeadRow | null>(null);
  const [emails, setEmails] = useState<{ projectName: string; sentAt: Date | null }[]>([]);
  const [brokers, setBrokers] = useState<Broker[]>([]);
  const [action, setAction] = useState<Action>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void readContactOnce(id).then((found) => { if (live) setContact(found); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id]);
  useEffect(() => watchVipAccessForContact(id, setLinks, () => setFailed(true)), [id]);
  useEffect(() => watchSelections(setSelections, () => setFailed(true), { contactId: id }), [id]);
  useEffect(() => watchBrokers(setBrokers, () => setBrokers([])), []);
  const leadId = contact?.leadId ?? null, email = contact?.email ?? null;
  useEffect(() => {
    if (!leadId) return;
    let live = true;
    void readLeadOnce(leadId).then((row) => { if (live) setLead(row); }).catch(() => {});
    return () => { live = false; };
  }, [leadId]);
  useEffect(() => {
    if (!email) return;
    let live = true;
    void readOffersTo(email).then((rows) => { if (live) setEmails(rows); }).catch(() => {});
    return () => { live = false; };
  }, [email]);

  const active = links.find((link) => !link.revokedAt) ?? null;
  const manager = brokers.find((b) => b.id === active?.managerId);

  if (failed) return <Callout tone="danger">კლიენტის მონაცემები ვერ ჩაიტვირთა. განაახლეთ გვერდი.</Callout>;
  if (contact === undefined) return <EmptyState text="იტვირთება..." />;
  if (contact === null) return <EmptyState text="ასეთი კლიენტი კონტაქტებში არ არის." action={<ButtonLink href="/admin/contacts">კონტაქტებზე დაბრუნება</ButtonLink>} />;

  const name = contact.name || (contact.phone ? `+${contact.phone}` : contact.email) || "უსახელო კლიენტი";
  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[1.2rem] font-semibold text-petrol">{name}</h1>
          {active && <Badge><Crown className="mr-1 inline size-3" />VIP წევრი{manager ? ` · მენეჯერი: ${pick(manager.name, "ka")}` : ""}</Badge>}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.82rem] text-petrol/80">
          {contact.phone && <a href={contactWhatsappHref(contact.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-petrol"><WhatsAppIcon className="size-3.5 text-brand-700" />+{contact.phone}</a>}
          {contact.email && <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 hover:text-petrol"><Mail className="size-3.5 text-brand-700" />{contact.email}</a>}
          <span>ენა: {contact.locale ? localeLabel(contact.locale) : "არ არის მითითებული"}</span>
        </div>
        {contact.note && <p className="mt-2 max-w-2xl text-[0.8rem] leading-relaxed text-petrol/80">{contact.note}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant={action === "send" ? "primary" : "secondary"} icon={<Send className="size-3.5" />} onClick={() => setAction(action === "send" ? null : "send")}>პროექტის გაგზავნა</Button>
          <ButtonLink href={`/admin/selections/new?contact=${encodeURIComponent(contact.id)}`} icon={<ListChecks className="size-3.5" />}>ბინების შერჩევა</ButtonLink>
          <Button variant={action === "vip" ? "primary" : "secondary"} icon={<Crown className="size-3.5" />} onClick={() => setAction(action === "vip" ? null : "vip")}>VIP წვდომა</Button>
        </div>
      </section>

      {action === "send" && <SendProject contact={contact} projects={projects} vip={active} onNeedVip={() => setAction("vip")} />}
      {action === "vip" && user && <VipAccess contact={contact} link={active} brokers={brokers} uid={user.uid} />}

      <History links={links} selections={selections} lead={lead} emails={emails} projects={projects} />
    </div>
  );
}

/** A language the contact has, or one chosen here; never a silent default. */
function useLanguage(contact: ContactRecord) {
  const [chosen, setChosen] = useState<Locale | "">(contact.locale ?? "");
  const field = !contact.locale && (
    <SelectField label="ენა" hint="კონტაქტს ენა არ აქვს: აირჩიეთ, რა ენაზე მისწეროთ." value={chosen}
      choices={[{ value: "", label: "აირჩიეთ ენა" }, ...locales.map((code) => ({ value: code, label: localeMeta[code].endonym }))]}
      onChange={(value) => setChosen(value as Locale | "")} />
  );
  return { locale: chosen || null, field };
}

function CopyText({ text, label = "კოპირება" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <Button size="sm" icon={<Copy className="size-3.5" />} onClick={() => void navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); })}>{done ? "დაკოპირდა" : label}</Button>;
}

/**
 * Any project, the VIP ones included. A VIP project goes out as the member's
 * personal link to it; without VIP access there is nothing to send yet, and
 * the screen says what to do instead of leaving the project out.
 */
function SendProject({ contact, projects, vip, onNeedVip }: { contact: ContactRecord; projects: Project[]; vip: VipAccessDoc | null; onNeedVip(): void }) {
  const [slug, setSlug] = useState("");
  const { locale, field } = useLanguage(contact);
  const project = projects.find((p) => p.slug === slug) ?? null;
  const closed = project?.visibility === "vip";
  const text = useMemo(() => {
    if (!project || !locale || (closed && !vip)) return "";
    const url = closed ? localeUrl(site.url, locale, `vip/${vip!.id}/projects/${project.slug}`) : null;
    return composeWhatsappOffer({ project, locale, recipientName: contact.name, url });
  }, [project, locale, closed, vip, contact.name]);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <h2 className="text-[0.9rem] font-semibold text-petrol">პროექტის გაგზავნა</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="პროექტი" value={slug} onChange={setSlug}
          choices={[{ value: "", label: "აირჩიეთ პროექტი" }, ...projects.map((p) => ({ value: p.slug, label: `${p.name}${p.visibility === "vip" ? " (VIP)" : ""}` }))]} />
        {field}
      </div>
      {closed && !vip && (
        <Callout tone="info">
          ეს VIP პროექტია და საჯარო გვერდი არ აქვს. გასაგზავნად კლიენტს ჯერ VIP წვდომა მიეცით.{" "}
          <button type="button" onClick={onNeedVip} className="font-medium text-brand-700 underline underline-offset-2">VIP წვდომა</button>
        </Callout>
      )}
      {text && (
        <>
          {closed && <p className="text-[0.76rem] text-petrol/80">ბმული კლიენტის პირადი VIP ბმულია ამ პროექტზე.</p>}
          <pre className="max-h-64 overflow-auto rounded-md border border-rule bg-surface-2 p-3 text-[0.78rem] leading-relaxed whitespace-pre-wrap text-petrol/90">{text}</pre>
          <div className="flex flex-wrap gap-2">
            {contact.phone && <a href={contactWhatsappHref(contact.phone, text)} target="_blank" rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-[0.8rem] font-medium text-on-brand hover:bg-brand-700"><WhatsAppIcon className="size-3.5" />WhatsApp-ში გახსნა</a>}
            {contact.email && <a href={`mailto:${contact.email}?subject=${encodeURIComponent(`Adress Realty: ${project!.name}`)}&body=${encodeURIComponent(text)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule px-3 text-[0.8rem] text-petrol/85 hover:text-petrol"><Mail className="size-3.5" />ელფოსტით</a>}
            <CopyText text={text} label="ტექსტის კოპირება" />
          </div>
        </>
      )}
    </section>
  );
}

/** Make the one link, or manage the one there is: a member has one key. */
function VipAccess({ contact, link, brokers, uid }: { contact: ContactRecord; link: VipAccessDoc | null; brokers: Broker[]; uid: string }) {
  const { locale, field } = useLanguage(contact);
  const [managerId, setManagerId] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const managers = [{ value: "", label: "არ არის არჩეული" }, ...brokers.filter((b) => b.active || b.id === link?.managerId).map((b) => ({ value: b.id, label: pick(b.name, "ka") || b.id }))];

  if (!link) {
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4 sm:p-5">
        <h2 className="text-[0.9rem] font-semibold text-petrol">VIP წვდომა</h2>
        <p className="max-w-2xl text-[0.78rem] leading-relaxed text-petrol/80">კლიენტი მიიღებს პირად ბმულს მთელ VIP კოლექციაზე. ახლა მონიშნული და მომავალში დამატებული VIP პროექტები ერთ ბმულზე ჩანს.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field}
          <SelectField label="პირადი მენეჯერი" value={managerId} choices={managers.filter((m) => m.value === "" || brokers.find((b) => b.id === m.value)?.active)} onChange={setManagerId} />
        </div>
        {error && <Callout tone="danger">{error}</Callout>}
        <Button variant="primary" icon={<Link2 className="size-3.5" />} busy={busy} disabled={busy || !locale} className="self-start" onClick={() => {
          if (!locale) return;
          setBusy(true); setError("");
          void createVipAccess({ locale, recipientName: contact.name ?? "", contactId: contact.id, managerId: managerId || null }, uid)
            .catch(() => setError("ბმული ვერ შეიქმნა. სცადეთ თავიდან.")).finally(() => setBusy(false));
        }}>VIP ბმულის შექმნა</Button>
      </section>
    );
  }

  const url = `${site.url}${vipAccessPath(link.locale, link.id)}`;
  const invite = fill(pick(dict.vip.invite, link.locale), { name: link.recipientName ? `, ${link.recipientName}` : "", link: url });
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <h2 className="text-[0.9rem] font-semibold text-petrol">VIP წვდომა</h2>
      <p className="font-mono text-[0.78rem] break-all text-petrol/90">{url}</p>
      <p className="text-[0.76rem] text-petrol/80">{localeLabel(link.locale)} · {link.viewCount ? `გახსნა ${link.viewCount}-ჯერ${link.lastViewedAt ? `, ბოლოს ${formatAgo(new Date(link.lastViewedAt))}` : ""}` : "ჯერ არ გაუხსნია"}</p>
      <div className="flex flex-wrap items-end gap-2">
        <CopyText text={url} label="ბმულის კოპირება" />
        <a href={contact.phone ? contactWhatsappHref(contact.phone, invite) : `https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 text-[0.75rem] text-petrol/85 hover:text-petrol"><WhatsAppIcon className="size-3.5 text-brand-700" />გაგზავნა WhatsApp-ით</a>
        <a href={`${vipAccessPath(link.locale, link.id)}?preview`} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-rule px-2.5 text-[0.75rem] text-petrol/85 hover:text-petrol"><ExternalLink className="size-3.5" />ნახვა</a>
        <Button size="sm" variant="ghost" onClick={() => { if (confirm("ბმული გაუქმდება და კლიენტი კოლექციას ვეღარ ნახავს. გავაუქმოთ?")) void revokeVipAccess(link.id); }}>გაუქმება</Button>
      </div>
      <SelectField label="პირადი მენეჯერი" value={link.managerId ?? ""} choices={managers} className="max-w-xs"
        onChange={(value) => { setError(""); void setVipManager(link.id, value || null).catch(() => setError("მენეჯერი ვერ შეინახა.")); }} />
      {error && <Callout tone="danger">{error}</Callout>}
    </section>
  );
}

/** What has happened with this person, newest first, each line where it lives. */
function History({ links, selections, lead, emails, projects }: { links: VipAccessDoc[]; selections: SelectionDoc[]; lead: LeadRow | null; emails: { projectName: string; sentAt: Date | null }[]; projects: Project[] }) {
  const projectName = (slug: string) => projects.find((p) => p.slug === slug)?.name ?? slug;
  const seen = (count: number, last: string | null) => count ? ` · ნახა ${count}-ჯერ${last ? `, ბოლოს ${formatAgo(new Date(last))}` : ""}` : " · ჯერ არ უნახავს";
  const rows: { at: number; date: Date | null; text: string; href?: string }[] = [
    ...links.map((l) => ({ at: Date.parse(l.createdAt ?? "") || 0, date: l.createdAt ? new Date(l.createdAt) : null,
      text: `VIP ბმული${l.revokedAt ? " (გაუქმებულია)" : ""}${seen(l.viewCount, l.lastViewedAt)}` })),
    ...selections.map((s) => ({ at: Date.parse(s.createdAt ?? "") || 0, date: s.createdAt ? new Date(s.createdAt) : null, href: `/admin/selections/${s.id}`,
      text: `შერჩევა: ${s.items.length} ბინა (${[...new Set(s.items.map((i) => projectName(i.projectSlug)))].join(", ")})${s.revokedAt ? " (გაუქმებულია)" : ""}${seen(s.viewCount, s.lastViewedAt)}` })),
    ...(lead ? [{ at: lead.createdAt?.getTime() ?? 0, date: lead.createdAt ?? null, href: lead.placement === "vip_request" || lead.placement === "vip_paid" ? `/admin/vip?lead=${lead.id}` : "/admin",
      text: `მოთხოვნა საიტიდან: ${placementLabel(lead.placement)}${lead.project?.name ? ` · ${lead.project.name}` : ""}` }] : []),
    ...emails.map((e) => ({ at: e.sentAt?.getTime() ?? 0, date: e.sentAt, text: `ელფოსტა: ${e.projectName}` })),
  ].sort((a, b) => b.at - a.at);

  return (
    <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <h2 className="text-[0.9rem] font-semibold text-petrol">ისტორია</h2>
      {rows.length === 0 ? <p className="mt-2 text-[0.8rem] text-petrol/80">ჯერ არაფერი გაგზავნილა.</p> : (
        <ul className="mt-3 divide-y divide-rule">
          {rows.map((row, i) => (
            <li key={i} className="flex flex-wrap gap-x-4 gap-y-1 py-2 text-[0.8rem]">
              <span className="w-28 shrink-0 text-petrol/70 tabular-nums">{formatWhen(row.date)}</span>
              {row.href ? <Link href={row.href} className="text-petrol/90 hover:text-brand-700 hover:underline">{row.text}</Link> : <span className="text-petrol/90">{row.text}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[0.72rem] text-petrol/70">WhatsApp-ით გაგზავნილი აქ არ ჩანს: გაგზავნას WhatsApp-ში აჭერთ და პანელი ამას ვერ ხედავს.</p>
    </section>
  );
}
