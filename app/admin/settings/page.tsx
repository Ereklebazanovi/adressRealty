import { AdminShell } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * The values the office changes without a developer: the lari rate and the
 * contact details. Everything else about the site — copy, projects, prices —
 * stays in the repo, where it is reviewable.
 */
export default function AdminSettingsPage() {
  return (
    <AdminShell>
      <PageHeader title={ui.settings} description={ui.settingsLead} />
      <div className="mt-4">
        <SettingsForm />
      </div>
    </AdminShell>
  );
}
