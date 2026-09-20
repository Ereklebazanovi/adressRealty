import { AdminShell } from "@/components/admin/admin-shell";
import { ProjectsTable } from "@/components/admin/projects-table";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * The portfolio.
 *
 * The page's own actions — "new project", "import from the repo" — belong to
 * the table rather than to this header, because both need the signed-in user
 * and the live row set to decide whether they are even available.
 */
export default function AdminProjectsPage() {
  return (
    <AdminShell>
      <PageHeader title={ui.projects} description={ui.projectsLead} />
      <div className="mt-4">
        <ProjectsTable />
      </div>
    </AdminShell>
  );
}
