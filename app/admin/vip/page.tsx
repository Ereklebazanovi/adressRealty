import { AdminShell } from "@/components/admin/admin-shell";
import { VipAdmin } from "@/components/admin/vip-admin";
import { VipLeadFlow } from "@/components/admin/vip-lead-flow";
import { PageHeader } from "@/components/admin/ui";
import { vipUi } from "@/components/admin/copy";

/**
 * /admin/vip - members' links, the VIP page's words and the bank-details PDF.
 *
 * `?contact=` fills the new-link form from a contact row, the way
 * `/admin/selections/new?contact=` does. `?lead=` is a focused route from a
 * VIP request: it keeps the person and next action in view before a link is
 * created, so the broker does not have to infer the workflow from tabs.
 */
export default async function AdminVipPage({ searchParams }: PageProps<"/admin/vip">) {
  const { contact, lead } = await searchParams;
  const contactId = typeof contact === "string" && contact ? contact : null;
  const leadId = typeof lead === "string" && lead ? lead : null;

  return (
    <AdminShell>
      <PageHeader
        title={leadId ? vipUi.flowTitle : vipUi.title}
        description={leadId ? vipUi.flowLead : vipUi.lead}
      />
      <div className="mt-4">
        {leadId ? <VipLeadFlow key={leadId} leadId={leadId} /> : <VipAdmin key={contactId ?? "general"} contactId={contactId} />}
      </div>
    </AdminShell>
  );
}
