import { AdminShell } from "@/components/admin/admin-shell";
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
    </AdminShell>
  );
}
