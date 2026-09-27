import { AdminShell } from "@/components/admin/admin-shell";
import { PagesAdmin } from "@/components/admin/pages-admin";
import { PageHeader } from "@/components/admin/ui";
import { pagesUi } from "@/components/admin/copy";

/** /admin/pages - the words and photos of the site's editorial pages (2026-09-27). */
export default function AdminPagesPage() {
  return (
    <AdminShell>
      <PageHeader title={pagesUi.title} description={pagesUi.lead} />
      <div className="mt-4">
        <PagesAdmin />
      </div>
    </AdminShell>
  );
}
