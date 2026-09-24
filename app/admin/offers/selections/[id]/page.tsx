import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SelectionBuilder } from "@/components/admin/selection-builder";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";

/**
 * /admin/offers/selections/{id} - edit a selection that already exists.
 *
 * The same form as /new, loaded with the selection. What it may change and
 * what it may not is the edit rule in `firestore.rules`; the form only
 * mirrors it. `new` is a static segment beside this one, so it always wins
 * over being read as an id.
 */

/** Live prices, for the same reason as /new: a fresh apartment is snapshotted here. */
export const dynamic = "force-dynamic";

export default async function AdminSelectionEditPage({
  params,
}: PageProps<"/admin/offers/selections/[id]">) {
  const { id } = await params;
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
        <PageHeader title={ui.selEditTitle} description={ui.selEditLead} />
      </div>
      <div className="mt-4 max-w-3xl">
        {/* Keyed by id, so moving from one selection's edit screen to
            another's starts a fresh form instead of carrying state over. */}
        <SelectionBuilder
          key={id}
          projects={projects}
          initialContactId={null}
          fromId={null}
          editId={id}
        />
      </div>
    </AdminShell>
  );
}
