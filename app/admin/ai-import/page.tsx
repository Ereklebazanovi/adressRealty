import { AdminShell } from "@/components/admin/admin-shell";
import { AiImportAdmin } from "@/components/admin/ai-import-admin";

/**
 * Kept reachable by its own URL while the office returns to workbook review.
 * AdminShell supplies the ordinary auth gate; no portfolio is read on the
 * server and no navigation entry advertises this temporary reader.
 */
export default function AdminAiImportPage() {
  return <AdminShell><AiImportAdmin /></AdminShell>;
}
