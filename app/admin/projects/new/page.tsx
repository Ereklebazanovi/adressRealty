import { AdminShell } from "@/components/admin/admin-shell";
import { ProjectEditor } from "@/components/admin/project-editor";

/**
 * A static route rather than a mode on `[slug]`, so "new" can never be
 * mistaken for a project whose slug happens to be "new".
 */
export default function AdminProjectNewPage() {
  return (
    <AdminShell>
      <ProjectEditor slug={null} />
    </AdminShell>
  );
}
