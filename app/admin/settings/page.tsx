import { AdminShell } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readNbgRates } from "@/lib/fx-read";

/**
 * The values the office changes without a developer: the fallback lari rate
 * and the contact details. Everything else about the site — copy, projects,
 * prices — stays in the repo, where it is reviewable.
 *
 * The National Bank's rate is read here, on the server, because NBG's API
 * sends no CORS headers and the form cannot ask it from the browser.
 */
export default async function AdminSettingsPage() {
  const nbg = await readNbgRates();

  return (
    <AdminShell>
      <PageHeader title={ui.settings} description={ui.settingsLead} />
      <div className="mt-4">
        <SettingsForm nbg={nbg} />
      </div>
    </AdminShell>
  );
}
