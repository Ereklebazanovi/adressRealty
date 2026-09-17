import { AdminShell } from "@/components/admin/admin-shell";
import { LeadsTable } from "@/components/admin/leads-table";
import { ui } from "@/components/admin/copy";

/**
 * The panel's home screen is the pipeline.
 *
 * Leads are the one thing that arrives on its own, so this is what a broker
 * should be looking at when they open the panel. Projects and settings get
 * their own routes when they land; this stays the landing page.
 */
export default function AdminLeadsPage() {
  return (
    <AdminShell>
      <div className="flex items-center gap-3.5">
        <span className="h-px w-10 shrink-0 bg-brand-600" />
        <h1 className="font-display text-[1.6rem] leading-tight font-medium text-petrol sm:text-[2rem]">
          {ui.leads}
        </h1>
      </div>
      <div className="mt-9">
        <LeadsTable />
      </div>
    </AdminShell>
  );
}
