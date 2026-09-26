import { AdminShell } from "@/components/admin/admin-shell";
import { TourPackagesAdmin } from "@/components/admin/tour-packages-admin";
import { PageHeader } from "@/components/admin/ui";
import { tourUi } from "@/components/admin/copy";

/** /admin/tour - the tour packages shown on /tour (2026-09-27). */
export default function AdminTourPage() {
  return (
    <AdminShell>
      <PageHeader title={tourUi.title} description={tourUi.lead} />
      <div className="mt-4">
        <TourPackagesAdmin />
      </div>
    </AdminShell>
  );
}
