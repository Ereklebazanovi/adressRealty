import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SelectionBuilder } from "@/components/admin/selection-builder";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";

/**
 * /admin/offers/selections/new - build one personal selection.
 *
 * `?contact=` starts from a contact (the shortcut on a contact's row);
 * `?from=` starts from an existing selection, which is how one is "edited":
 * a link shows what was sent, so a change is a new link and the old one
 * revoked.
 */

/**
 * `fresh`, like /admin/offers: this screen snapshots a price into what the
 * client is sent, and a sold apartment must not still be pickable.
 */
export const dynamic = "force-dynamic";

export default async function AdminSelectionNewPage({
  searchParams,
}: PageProps<"/admin/offers/selections/new">) {
  const { contact, from } = await searchParams;
  const projects = await readProjects({ fresh: true });

  return (
    <AdminShell>
      <Link
        href="/admin/offers/selections"
        className="inline-flex items-center gap-1.5 text-[0.78rem] text-petrol/60 transition-colors hover:text-petrol"
      >
        <ArrowLeft className="size-3.5" />
        {ui.selections}
      </Link>
      <div className="mt-3">
        <PageHeader title={ui.selectionNew} description={ui.selectionNewLead} />
      </div>
      <div className="mt-4 max-w-3xl">
        <SelectionBuilder
          projects={projects}
          initialContactId={typeof contact === "string" && contact ? contact : null}
          fromId={typeof from === "string" && from ? from : null}
        />
      </div>
    </AdminShell>
  );
}
