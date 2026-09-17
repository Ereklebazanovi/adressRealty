import { LoginForm } from "@/components/admin/login-form";

/**
 * Deliberately outside `AdminShell` — and so outside `AuthGate`, which would
 * otherwise redirect an anonymous visitor away from the one page that exists
 * to let them sign in.
 */
export default function AdminLoginPage() {
  return <LoginForm />;
}
