import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SelectionsList } from "@/components/admin/selections-list";
import { ButtonLink, PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";

/**
 * /admin/offers/selections - the personal links sent, and who has opened one.
 *
 * Under /admin/offers for the same reason as the history: it is the offers
 * job, the tab stays lit, and the mobile bar is five icons on purpose.
 *
 * `?contact=` narrows it to one contact, which is how a contact's own
 * history is reached from a row here.
 */

/** "Price changed since sending" is only true against the live price. */
export const dynamic = "force-dynamic";

export default async function AdminSelectionsPage({
  searchParams,
}: PageProps<"/admin/offers/selections">) {
  const { contact } = await searchParams;
  const contactId = typeof contact === "string" && contact ? contact : null;
  const projects = await readProjects({ fresh: true });

  return (
    <AdminShell>
      <Link
        href="/admin/offers"
        className="inline-flex items-center gap-1.5 text-[0.78rem] text-petrol/60 transition-colors hover:text-petrol"
      >
        <ArrowLeft className="size-3.5" />
        {ui.offers}
      </Link>
      <div className="mt-3">
        <PageHeader
          title={ui.selections}
          description={ui.selectionsLead}
          actions={
            <ButtonLink
              href={
                contactId
                  ? `/admin/offers/selections/new?contact=${contactId}`
                  : "/admin/offers/selections/new"
              }
              variant="primary"
              icon={<Plus className="size-3.5" />}
            >
              {ui.selectionNew}
            </ButtonLink>
          }
        />
      </div>
      <div className="mt-4">
        <SelectionsList projects={projects} contactId={contactId} />
      </div>
    </AdminShell>
  );
}
