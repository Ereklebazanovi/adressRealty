import { AdminShell } from "@/components/admin/admin-shell";
import { AdminBrokersPortfolio } from "@/components/admin/admin-portfolio";
import { PageHeader } from "@/components/admin/ui";
import { brokersUi } from "@/components/admin/copy";

/**
 * /admin/brokers (2026-09-27). The project list is read fresh, VIP included,
 * so a broker can be attached to any project the office sells, including one
 * published a minute ago.
 */
export const dynamic = "force-dynamic";

export default function AdminBrokersPage() {
  return (
    <AdminShell>
      <PageHeader title={brokersUi.title} description={brokersUi.lead} />
      <div className="mt-4">
        <AdminBrokersPortfolio />
      </div>
    </AdminShell>
  );
}
