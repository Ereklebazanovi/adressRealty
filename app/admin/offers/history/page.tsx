import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { OffersHistory } from "@/components/admin/offers-history";
import { PageHeader } from "@/components/admin/ui";
import { ui } from "@/components/admin/copy";

/**
 * /admin/offers/history — the sent log, read back.
 *
 * Under /admin/offers rather than beside it in the nav, because it is the
 * same job seen backwards: the tab stays lit (the nav matches by prefix) and
 * the toolbar does not grow a sixth item for a screen opened once a week.
 */
export default function AdminOffersHistoryPage() {
  return (
    <AdminShell>
      <Link
        href="/admin/offers"
        className="inline-flex items-center gap-1.5 text-[0.78rem] text-petrol/60 transition-colors hover:text-petrol"
      >
        <ArrowLeft className="size-3.5" />
        {ui.offers}
      </Link>
      <div className="mt-3">
        <PageHeader title={ui.history} description={ui.historyLead} />
      </div>
      <div className="mt-4">
        <OffersHistory />
      </div>
    </AdminShell>
  );
}
