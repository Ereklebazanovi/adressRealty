import Link from "next/link";
import { History } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { OfferForm } from "@/components/admin/offer-form";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";
import { readSiteSettings } from "@/lib/firebase/settings-read";

/**
 * /admin/offers — one project, one client, one email.
 *
 * The portfolio and the office number are read here, on the server, rather
 * than in the form. Both are things the composed message contains, and the
 * route handler reads them from the same two functions when it sends — so
 * reading them once, in one place, is what keeps the preview and the delivered
 * message from disagreeing about a price or a phone number.
 *
 * Projects are public-read, so nothing here is disclosed that the site does
 * not already publish; the gate that matters is on `/api/offers`, which is
 * the only thing able to send.
 */

/** A price edited five minutes ago must be the price the client is quoted. */
export const dynamic = "force-dynamic";

export default async function AdminOffersPage() {
  // Neither is worth failing the screen over: an offer can be composed without
  // a phone number in the signature, and `readProjects` already falls back.
  //
  // `fresh` because this screen quotes a price to a named client and links
  // them to a page that must exist. An hour-old catalogue is fine on the site
  // and is not fine here — see the option's own note.
  const [projects, settings] = await Promise.all([
    readProjects({ fresh: true }),
    readSiteSettings().catch(() => null),
  ]);

  return (
    <AdminShell>
      <PageHeader
        title={ui.offers}
        description={ui.offersLead}
        actions={
          <Link
            href="/admin/offers/history"
            className="inline-flex items-center gap-1.5 text-[0.78rem] text-petrol/60 transition-colors hover:text-petrol"
          >
            <History className="size-3.5" />
            {ui.historyLink}
          </Link>
        }
      />
      <div className="mt-4">
        <OfferForm
          projects={projects}
          phone={settings?.phoneIntl ?? null}
        />
      </div>
    </AdminShell>
  );
}
