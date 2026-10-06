import { AdminShell } from "@/components/admin/admin-shell";
import { AssistantAdmin } from "@/components/admin/assistant-admin";

/** The page is a public shell. Broker-authenticated client requests fetch the
 * private conversations only after the existing gate restores the session. */
export default function AssistantPage() {
  return <AdminShell wide workspace><AssistantAdmin /></AdminShell>;
}
