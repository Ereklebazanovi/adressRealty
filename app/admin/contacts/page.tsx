import { AdminShell } from "@/components/admin/admin-shell";
import { ContactsTable } from "@/components/admin/contacts-table";
import { PageHeader } from "@/components/admin/ui";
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
      <PageHeader title={ui.contacts} description={ui.contactsLead} />
      <div className="mt-4">
        <ContactsTable />
      </div>
    </AdminShell>
  );
}
