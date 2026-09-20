import { AdminShell } from "@/components/admin/admin-shell";
import { ResetPanel } from "@/components/admin/reset-panel";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * Emptying the database, on purpose.
 *
 * Deliberately absent from `PAGES` in `admin-shell.tsx`: it is reached by
 * typing the address, which is the point. A broker moving through the panel
 * at speed should not be one mis-click away from the leads table's delete-all
 * button, and a maintenance action nobody needs weekly does not earn a tab.
 *
 * It is still behind `AdminShell`, so it is still behind the gate and still
 * behind the security rules — being unlisted is convenience, not protection.
 */
export default function AdminResetPage() {
  return (
    <AdminShell>
      <PageHeader title={ui.reset} description={ui.resetLead} />
      <div className="mt-4 max-w-2xl">
        <ResetPanel />
      </div>
    </AdminShell>
  );
}
