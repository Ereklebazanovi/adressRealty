import { AdminShell } from "@/components/admin/admin-shell";
import { ContentHub } from "@/components/admin/content-hub";
import { PageHeader } from "@/components/admin/ui";
import { contentUi } from "@/components/admin/copy";

/**
 * /admin/content - the phone's way into the site-content screens (tour
 * packages, brokers, partners). A desktop never needs it: the sidebar lists
 * each screen directly. See `phoneHub` in admin-shell.tsx.
 */
export default function AdminContentPage() {
  return (
    <AdminShell>
      <PageHeader title={contentUi.title} description={contentUi.lead} />
      <div className="mt-4">
        <ContentHub />
      </div>
    </AdminShell>
  );
}
