import { Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SelectionsList } from "@/components/admin/selections-list";
import { ButtonLink, PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";

/**
 * /admin/selections - the personal links sent, and who has opened one.
 *
 * A section of its own in the nav, not a screen under /admin/offers. It
 * started there, on the reasoning that it was the offers job seen another
 * way; in practice it is the broker's daily WhatsApp tool, and a button in
 * another page's header was where nobody looked for it. The old path
 * redirects here - see `next.config.ts`.
 *
 * `?contact=` narrows it to one contact, which is how a contact's own
 * history is reached from a row here.
 */

/** "Price changed since sending" is only true against the live price. */
export const dynamic = "force-dynamic";

export default async function AdminSelectionsPage({
  searchParams,
}: PageProps<"/admin/selections">) {
  const { contact } = await searchParams;
  const contactId = typeof contact === "string" && contact ? contact : null;
  const projects = await readProjects({ fresh: true, includeVip: true });

  return (
    <AdminShell>
      <PageHeader
        title={ui.selections}
        description={ui.selectionsLead}
        actions={
          <ButtonLink
            href={
              contactId
                ? `/admin/selections/new?contact=${contactId}`
                : "/admin/selections/new"
            }
            variant="primary"
            icon={<Plus className="size-3.5" />}
          >
            {ui.selectionNew}
          </ButtonLink>
        }
      />
      <div className="mt-4">
        <SelectionsList projects={projects} contactId={contactId} />
      </div>
    </AdminShell>
  );
}
