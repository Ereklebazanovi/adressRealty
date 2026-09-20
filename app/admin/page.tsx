import { AdminShell } from "@/components/admin/admin-shell";
import { LeadsTable } from "@/components/admin/leads-table";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * The panel's home screen is the pipeline.
 *
 * Leads are the one thing that arrives on its own, so this is what a broker
 * should be looking at when they open the panel. Projects and settings have
 * their own routes; this stays the landing page.
 */
export default function AdminLeadsPage() {
  return (
    <AdminShell>
      <PageHeader title={ui.leads} description={ui.leadsLead} />
      <div className="mt-4">
        <LeadsTable />
      </div>
    </AdminShell>
  );
}
