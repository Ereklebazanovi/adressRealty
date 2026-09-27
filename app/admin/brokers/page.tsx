import { AdminShell } from "@/components/admin/admin-shell";
import { BrokersAdmin } from "@/components/admin/brokers-admin";
import { PageHeader } from "@/components/admin/ui";
import { brokersUi } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";

/**
 * /admin/brokers (2026-09-27). The project list is read fresh, VIP included,
 * so a broker can be attached to any project the office sells, including one
 * published a minute ago.
 */
export const dynamic = "force-dynamic";

export default async function AdminBrokersPage() {
  const projects = await readProjects({ fresh: true, includeVip: true });
  return (
    <AdminShell>
      <PageHeader title={brokersUi.title} description={brokersUi.lead} />
      <div className="mt-4">
        <BrokersAdmin projects={projects.map(({ slug, name }) => ({ slug, name }))} />
      </div>
    </AdminShell>
  );
}
