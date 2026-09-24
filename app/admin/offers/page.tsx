import { History, ListChecks } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { OfferForm } from "@/components/admin/offer-form";
import { ButtonLink, PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";
import { readProjects } from "@/lib/firebase/projects-read";
import { readSiteSettings } from "@/lib/firebase/settings-read";

/**
 * /admin/offers - compose one project offer for WhatsApp or email.
 *
 * The portfolio and the office number are read here, on the server, rather
 * than in the form. The email route handler reads them again when it sends,
 * because a broker should not quote a price from stale client state. WhatsApp
 * opens a prefilled chat from this screen, so its text uses this fresh read.
 *
 * Projects are public-read, so nothing here is disclosed that the site does
 * not already publish; the gate that matters for email is on `/api/offers`.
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
          <>
            {/* The multi-apartment, trackable version of a WhatsApp offer,
                one level down like the history. */}
            <ButtonLink
              href="/admin/offers/selections"
              icon={<ListChecks className="size-3.5" />}
            >
              {ui.selections}
            </ButtonLink>
            <ButtonLink
              href="/admin/offers/history"
              icon={<History className="size-3.5" />}
            >
              {ui.historyLink}
            </ButtonLink>
          </>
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
