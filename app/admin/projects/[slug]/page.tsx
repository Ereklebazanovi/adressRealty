import { AdminShell } from "@/components/admin/admin-shell";
import { AvailabilityAdmin } from "@/components/admin/availability-admin";
import { ProjectEditor } from "@/components/admin/project-editor";

/**
 * The editor reads its own data in the browser as the signed-in broker, so
 * this page only has to hand it the slug — there is nothing to fetch on the
 * server, and nothing that could leak into the public shell.
 */
export default async function AdminProjectEditPage({
  params,
}: PageProps<"/admin/projects/[slug]">) {
  const { slug } = await params;

  return (
    <AdminShell>
      <ProjectEditor slug={slug} />
      {/* The apartment board (2026-09-27): its own document and its own
          save, below the project form rather than inside it - see
          lib/availability.ts. */}
      <div className="mt-6">
        <AvailabilityAdmin slug={slug} />
      </div>
    </AdminShell>
  );
}
