import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { ContactsTable } from "@/components/admin/contacts-table";
import { ButtonLink, PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * /admin/contacts — the book a group send draws from.
 *
 * Entirely client-side below the shell, like the leads table and unlike the
 * offer screen: this is a live list two brokers may be editing at once, and
 * there is nothing here the server needs to resolve first.
 */
export default function AdminContactsPage() {
  return (
    <AdminShell>
      <PageHeader
        title={ui.contacts}
        description={ui.contactsLead}
        actions={
          // The step after a contact is a personal offer, not the mailing -
          // this used to point at the email screen when that was "the offer".
          <ButtonLink
            href="/admin/selections/new"
            icon={<ArrowUpRight className="size-3.5" />}
          >
            {ui.contactsOpenOffers}
          </ButtonLink>
        }
      />
      <details className="mt-4 rounded-lg border border-rule bg-surface px-4 py-3 text-[0.8rem] text-petrol/80">
        <summary className="cursor-pointer font-medium text-petrol">
          {ui.contactsFlowTitle}
        </summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed">
          <li>
            <Link href="/admin" className="text-brand-700 underline-offset-2 hover:underline">
              {ui.leads}
            </Link>
            : {ui.contactsFlowLeads}
          </li>
          <li>{ui.contactsFlowManual}</li>
          <li>
            <Link href="/admin/selections" className="text-brand-700 underline-offset-2 hover:underline">
              {ui.selectionsNav}
            </Link>
            : {ui.contactsFlowOffers}
          </li>
        </ol>
      </details>
      <div className="mt-4">
        <ContactsTable />
      </div>
    </AdminShell>
  );
}
