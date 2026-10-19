import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminClientPortfolio } from "@/components/admin/admin-portfolio";
import { ui } from "@/components/admin/copy";

/**
 * /admin/contacts/{id} - one client: who they are, the three things the office
 * sends them, and what has happened (components/admin/client-page.tsx).
 * Entirely client-side below the shell: the HTML is a public shell, and the
 * portfolio, VIP projects included, is read with the broker's own session.
 */
export default async function AdminClientPage({ params }: PageProps<"/admin/contacts/[id]">) {
  const { id } = await params;
  return (
    <AdminShell>
      <Link href="/admin/contacts" className="inline-flex items-center gap-1.5 text-[0.78rem] text-petrol/70 transition-colors hover:text-petrol">
        <ArrowLeft className="size-3.5" />
        {ui.contacts}
      </Link>
      <div className="mt-3 max-w-4xl">
        <AdminClientPortfolio key={id} id={id} />
      </div>
    </AdminShell>
  );
}
