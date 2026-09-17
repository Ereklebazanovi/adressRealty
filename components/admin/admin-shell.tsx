"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { cn } from "@/lib/utils";
import { ui } from "./copy";
import { AuthGate } from "./auth-gate";
import { useAuth } from "./auth-provider";

/** Every page in the panel, in the order a broker's day runs through them. */
const PAGES = [
  { href: "/admin", label: ui.leads, exact: true },
  { href: "/admin/projects", label: ui.projects, exact: false },
  { href: "/admin/settings", label: ui.settings, exact: false },
] as const;

/**
 * The chrome around every signed-in admin page.
 *
 * The gate lives here rather than in `app/admin/layout.tsx` because the login
 * screen is also under /admin and must not be behind it — a layout-level gate
 * would bounce an anonymous visitor away from the very page that lets them
 * stop being anonymous.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <div className="flex min-h-dvh flex-col">
        <AdminHeader />
        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-6 lg:py-14">
          {children}
        </main>
      </div>
    </AuthGate>
  );
}

function AdminHeader() {
  const { user, signOutNow } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-ivory/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-8">
          {/* The mark and wordmark, unlinked — a logo that quietly leaves the
              panel for the public site is worse than one that goes nowhere.
              The nav beside it is what navigates. */}
          <div className="flex shrink-0 items-center gap-3">
            <BrandMark className="size-9 shrink-0 text-brand-600" />
            <span className="hidden flex-col leading-none sm:flex">
              <span className="font-display text-[0.9rem] font-medium tracking-[0.2em] text-petrol">
                ADDRESS
              </span>
              <span className="mt-1 text-[0.58rem] font-medium tracking-[0.34em] text-brand-600">
                {ui.panel}
              </span>
            </span>
          </div>

          <AdminNav />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Which account is signed in matters in a shared office; below sm
              the buttons need the width more than the address does. */}
          {user?.email && (
            <span className="hidden max-w-[14rem] truncate text-[0.78rem] text-petrol/65 sm:block">
              {user.email}
            </span>
          )}

          <ThemeToggle />

          <button
            type="button"
            onClick={() => void signOutNow()}
            className="inline-flex items-center gap-2 rounded-lg border border-rule px-3 py-2 text-[0.78rem] text-petrol/80 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">{ui.signOut}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * Panel navigation.
 *
 * `/admin` is matched exactly — every route starts with it, so a prefix test
 * would light the leads tab on every page. The others match by prefix, so the
 * projects tab stays lit while a project is open at /admin/projects/<slug>.
 */
function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex min-w-0 items-center gap-1">
      {PAGES.map((page) => {
        const active = page.exact
          ? pathname === page.href
          : pathname === page.href || pathname.startsWith(`${page.href}/`);
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-2 text-[0.82rem] whitespace-nowrap transition-colors duration-300",
              active
                ? "bg-petrol/[0.06] text-petrol"
                : "text-petrol/65 hover:text-petrol",
            )}
          >
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
