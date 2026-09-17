import { AdminShell } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { ui } from "@/components/admin/copy";

/**
 * The values the office changes without a developer: the lari rate and the
 * contact details. Everything else about the site — copy, projects, prices —
 * stays in the repo, where it is reviewable.
 */
export default function AdminSettingsPage() {
  return (
    <AdminShell>
      <div className="flex items-center gap-3.5">
        <span className="h-px w-10 shrink-0 bg-brand-600" />
        <h1 className="font-display text-[1.6rem] leading-tight font-medium text-petrol sm:text-[2rem]">
          {ui.settings}
        </h1>
      </div>
      <div className="mt-9">
        <SettingsForm />
      </div>
    </AdminShell>
  );
}
