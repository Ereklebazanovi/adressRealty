import { AdminShell } from "@/components/admin/admin-shell";
import { ProjectsTable } from "@/components/admin/projects-table";
import { ui } from "@/components/admin/copy";

export default function AdminProjectsPage() {
  return (
    <AdminShell>
      <div className="flex items-center gap-3.5">
        <span className="h-px w-10 shrink-0 bg-brand-600" />
        <h1 className="font-display text-[1.6rem] leading-tight font-medium text-petrol sm:text-[2rem]">
          {ui.projects}
        </h1>
      </div>
      <div className="mt-9">
        <ProjectsTable />
      </div>
    </AdminShell>
  );
}
