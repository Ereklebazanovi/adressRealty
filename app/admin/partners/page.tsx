import { AdminShell } from "@/components/admin/admin-shell";
import { PartnersAdmin } from "@/components/admin/partners-admin";
import { PageHeader } from "@/components/admin/ui";
import { partnersUi } from "@/components/admin/copy";

/** /admin/partners - the non-developer partners (2026-09-27). */
export default function AdminPartnersPage() {
  return (
    <AdminShell>
      <PageHeader title={partnersUi.title} description={partnersUi.lead} />
      <div className="mt-4">
        <PartnersAdmin />
      </div>
    </AdminShell>
  );
}
