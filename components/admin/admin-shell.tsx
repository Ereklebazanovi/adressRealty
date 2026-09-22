"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Inbox, LogOut, Mail, Settings2, Users } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { cn } from "@/lib/utils";
import { ui } from "./copy";
import { AuthGate } from "./auth-gate";
import { useAuth } from "./auth-provider";
import { RefreshSiteButton } from "./refresh-button";

/**
 * Every page in the panel, in the order a broker's day runs through them.
 *
 * Each carries a glyph as well as a word: the labels are Georgian nouns of
 * similar length and colour, and at this size the icon is what the eye
 * actually lands on.
 *
 * Offers sits directly after leads because that is the sequence: a lead
 * arrives, somebody rings it, and the follow-up is written from the next tab
 * along.
 */
const PAGES = [
  { href: "/admin", label: ui.leads, icon: Inbox, exact: true },
  { href: "/admin/offers", label: ui.offers, icon: Mail, exact: false },
  { href: "/admin/contacts", label: ui.contacts, icon: Users, exact: false },
  { href: "/admin/projects", label: ui.projects, icon: Building2, exact: false },
  { href: "/admin/settings", label: ui.settings, icon: Settings2, exact: false },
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
        {/*
         * 72rem, not the site's 80rem. The widest thing in the panel is a
         * six-column table; past this the eye has to travel from a lead's
         * name to its status across empty centimetres.
         */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">
          {children}
        </main>
      </div>
    </AuthGate>
  );
}

function AdminHeader() {
  const { user, signOutNow } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-surface">
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4 sm:px-6">
        {/* The mark and wordmark, unlinked — a logo that quietly leaves the
            panel for the public site is worse than one that goes nowhere.
            The nav beside it is what navigates. */}
        <div className="flex shrink-0 items-center gap-2">
          <BrandMark className="size-6 shrink-0 text-brand-600" />
          <span className="hidden flex-col leading-none lg:flex">
            <span className="text-[0.78rem] font-semibold tracking-[0.14em] text-petrol">
              ADDRESS
            </span>
            <span className="mt-0.5 text-[0.6rem] text-petrol/50">
              {ui.panel}
            </span>
          </span>
        </div>

        <span className="hidden h-5 w-px shrink-0 bg-rule lg:block" />

        <AdminNav />

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <RefreshSiteButton />

          {/* Which account is signed in matters in a shared office; below lg
              the toolbar needs the width more than the address does. */}
          {user?.email && (
            <span className="hidden max-w-52 truncate text-[0.74rem] text-petrol/55 lg:block">
              {user.email}
            </span>
          )}

          {/* The site button, cut down to the toolbar height. */}
          <ThemeToggle className="size-8 rounded-md bg-surface" />

          <button
            type="button"
            onClick={() => void signOutNow()}
            title={ui.signOut}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule bg-surface px-2.5 text-[0.78rem] font-medium text-petrol/75 transition-colors hover:border-petrol/35 hover:bg-surface-2 hover:text-petrol"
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
    <nav className="-mx-1 flex min-w-0 items-center gap-0.5 overflow-x-auto px-1">
      {PAGES.map((page) => {
        const active = page.exact
          ? pathname === page.href
          : pathname === page.href || pathname.startsWith(`${page.href}/`);
        const Icon = page.icon;
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[0.8rem] whitespace-nowrap transition-colors",
              active
                ? "bg-petrol/7 font-medium text-petrol"
                : "text-petrol/60 hover:bg-petrol/4 hover:text-petrol",
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
