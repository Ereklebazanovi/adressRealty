import { AdminShell } from "@/components/admin/admin-shell";
import { ProjectsTable } from "@/components/admin/projects-table";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readNbgRates } from "@/lib/fx-read";

/**
 * The portfolio.
 *
 * The page's own actions — "new project", "import from the repo" — belong to
 * the table rather than to this header, because both need the signed-in user
 * and the live row set to decide whether they are even available.
 */
export default async function AdminProjectsPage() {
  // The table's lari column has to print what the site prints, and the site
  // prints the National Bank's rate. Read here because NBG sends no CORS
  // headers; the table falls back to the panel's rate when this is null.
  const nbg = await readNbgRates();

  return (
    <AdminShell>
      <PageHeader title={ui.projects} description={ui.projectsLead} />
      <div className="mt-4">
        <ProjectsTable liveUsdToGel={nbg?.gelPer.USD ?? null} />
      </div>
    </AdminShell>
  );
}
