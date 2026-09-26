import { AdminShell } from "@/components/admin/admin-shell";
import { VipAdmin } from "@/components/admin/vip-admin";
import { PageHeader } from "@/components/admin/ui";
import { vipUi } from "@/components/admin/copy";

/**
 * /admin/vip - members' links, the VIP page's words and the bank-details PDF.
 *
 * `?contact=` fills the new-link form from a contact row, the way
 * `/admin/selections/new?contact=` does.
 */
export default async function AdminVipPage({ searchParams }: PageProps<"/admin/vip">) {
  const { contact } = await searchParams;
  const contactId = typeof contact === "string" && contact ? contact : null;

  return (
    <AdminShell>
      <PageHeader title={vipUi.title} description={vipUi.lead} />
      <div className="mt-4">
        <VipAdmin contactId={contactId} />
      </div>
    </AdminShell>
  );
}
