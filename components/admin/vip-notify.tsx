"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Check, Mail } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { readContactOnce } from "@/lib/firebase/contacts-admin";
import { watchProjects, type ProjectRow } from "@/lib/firebase/projects-admin";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import { dict, fill } from "@/lib/dictionary";
import { pick } from "@/lib/i18n";
import { site } from "@/lib/site";
import type { VipAccessDoc } from "@/lib/vip";
import { SelectField } from "./controls";
import { localeLabel } from "./copy";
import { Callout } from "./ui";

/**
 * Telling members about a project that has just joined the VIP collection
 * (the user, 2026-10-19). The collection page shows it on their next visit,
 * but nobody visits without a reason. One message per member, in the
 * member's language, with their personal link to that project.
 *
 * WhatsApp has no sending API for us, so each member is one tap that opens
 * the chat with the text ready; the office still presses send, as with every
 * other WhatsApp message from the panel. Nothing is stored: the tick only
 * says which buttons were pressed on this screen.
 */
export function VipNotify({ links }: { links: VipAccessDoc[] }) {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [slug, setSlug] = useState("");
  const [contacts, setContacts] = useState<Record<string, ContactRecord | null>>({});
  const [failed, setFailed] = useState(false);
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());
  const members = useMemo(() => links.filter((link) => !link.revokedAt), [links]);

  useEffect(() => watchProjects((rows) => setProjects(rows.filter((row) => row.visibility === "vip")), () => setFailed(true)), []);
  useEffect(() => {
    let live = true;
    const missing = members.filter((m) => m.contactId && !(m.contactId in contacts)).map((m) => m.contactId!);
    if (!slug || !missing.length) return;
    void Promise.all(missing.map((id) => readContactOnce(id).then((found) => [id, found] as const)))
      .then((found) => { if (live) setContacts((old) => ({ ...old, ...Object.fromEntries(found) })); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [slug, members, contacts]);

  const project = projects.find((row) => row.slug === slug);
  if (!projects.length && !failed) return null;

  return (
    <section className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-[0.9rem] font-semibold text-petrol">
        <Bell className="size-4 text-brand-700" />
        ახალი VIP პროექტის გაზიარება წევრებთან
      </h2>
      <p className="mt-1 max-w-2xl text-[0.76rem] leading-relaxed text-petrol/80">
        აირჩიეთ პროექტი. თითოეულ წევრს გაეგზავნება მზა ტექსტი მის ენაზე, ამ პროექტის მის პირად ბმულთან ერთად. ღილაკი გახსნის WhatsApp-ს; გაგზავნას თქვენ დააჭერთ.
      </p>
      {failed && <Callout tone="danger" className="mt-3">პროექტები ან კონტაქტები ვერ ჩაიტვირთა. განაახლეთ გვერდი.</Callout>}
      <SelectField
        label="VIP პროექტი"
        value={slug}
        choices={[{ value: "", label: "აირჩიეთ პროექტი" }, ...projects.map((row) => ({ value: row.slug, label: row.name || row.slug }))]}
        onChange={(value) => { setSlug(value); setPressed(new Set()); }}
        className="mt-4 max-w-sm"
      />
      {project && (members.length === 0 ? (
        <p className="mt-4 text-[0.8rem] text-petrol/80">აქტიური VIP წევრი ჯერ არ არის.</p>
      ) : (
        <ul className="mt-4 divide-y divide-rule rounded-md border border-rule">
          {members.map((member) => {
            const contact = member.contactId ? contacts[member.contactId] : null;
            const url = `${site.url}/${member.locale}/vip/${member.id}/projects/${project.slug}`;
            const message = fill(pick(dict.vip.newProject, member.locale), {
              name: member.recipientName ? `, ${member.recipientName}` : "",
              project: project.name || project.slug,
              link: url,
            });
            // With the member's number the chat opens with them; without it,
            // WhatsApp asks whom to send it to.
            const whatsapp = contact?.phone ? contactWhatsappHref(contact.phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`;
            const press = () => setPressed((old) => new Set(old).add(member.id));
            return (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[0.84rem] font-medium text-petrol">{member.recipientName || "უსახელო წევრი"}</p>
                  <p className="text-[0.72rem] text-petrol/70">{localeLabel(member.locale)}{contact?.phone ? ` · +${contact.phone}` : " · ნომერი არ არის"}</p>
                </div>
                <div className="flex items-center gap-2">
                  {pressed.has(member.id) && <Check aria-label="გახსნილია" className="size-4 text-petrol/70" />}
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={press}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 text-[0.75rem] text-petrol/85 hover:text-petrol">
                    <WhatsAppIcon className="size-3.5 text-brand-700" />WhatsApp
                  </a>
                  {contact?.email && (
                    <a href={`mailto:${contact.email}?subject=${encodeURIComponent(`Adress Realty VIP: ${project.name || project.slug}`)}&body=${encodeURIComponent(message)}`} onClick={press}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 text-[0.75rem] text-petrol/85 hover:text-petrol">
                      <Mail className="size-3.5 text-brand-700" />ელფოსტა
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ))}
    </section>
  );
}
