"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Inbox,
  LogOut,
  Mail,
  Settings2,
  Sparkles,
  Crown,
  Plane,
  UserRound,
  Handshake,
  FileText,
  LayoutList,
  Users,
  MessageSquare,
} from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { cn } from "@/lib/utils";
import { brokersUi, contentUi, pagesUi, partnersUi, ui } from "./copy";
import { AuthGate } from "./auth-gate";
import { useAuth } from "./auth-provider";

/**
 * The chrome around every signed-in admin page.
 *
 * ## Why a sidebar and not a toolbar
 *
 * The sections used to live in the top bar, and below 1280px they collapsed
 * into a dropdown that showed only the current page. On the laptops this
 * office actually uses, that meant the panel had no visible navigation at
 * all: to find out what else existed you had to open a menu, and to know
 * where you were you had to read one word. A broker's report of it was "I get
 * lost", which is exactly what a hidden map produces.
 *
 * A rail fixes both at once. Every section is on screen all the time, the
 * current one is marked, and moving between them costs one click from
 * anywhere. It spends 15rem of width the content was not using - the widest
 * thing here is a six-column table, and the old layout was already capped
 * well short of the viewport.
 *
 * ## Why they are in two groups
 *
 * Flat items read as unrelated things, and a broker asking "where do I go for
 * X" has to remember rather than reason. Split, the panel states its own
 * shape: four screens are about **people moving through a pipeline** and two
 * are about **what the site says**. Nobody has to be told that the lari rate
 * is not where enquiries live.
 *
 * The gate lives here rather than in `app/admin/layout.tsx` because the login
 * screen is also under /admin and must not be behind it — a layout-level gate
 * would bounce an anonymous visitor away from the very page that lets them
 * stop being anonymous.
 */

type Page = {
  href: string;
  label: string;
  icon: typeof Inbox;
  /** `/admin` matches exactly; every other route starts with it. */
  exact?: boolean;
  /**
   * On a phone, an icon in the top bar instead of a tab in the bottom one.
   * See `MobileTabs` for why exactly one section is.
   */
  phoneTopBar?: boolean;
  /**
   * On a phone, neither: listed on the site-content hub (/admin/content),
   * which has the one top-bar icon for all of them. The desktop sidebar
   * still shows each as its own row. Added 2026-09-27, when tour packages,
   * brokers and partners would have put seven icons in a 360px bar.
   */
  phoneHub?: boolean;
};

/**
 * The two halves of the panel, in the order a broker's day runs through them.
 *
 * The personal offers (the `/admin/selections` screens) sit directly after
 * the requests because that is the sequence: a request arrives, somebody
 * rings it, and the follow-up is a WhatsApp offer written from the next tab
 * along. They used to be a button inside the email screen, which was the
 * wrong place for the tool a broker opens every day.
 *
 * The email screen follows, named for what it does - "დაგზავნა (Email)" -
 * because two tabs both called "offers" is exactly the confusion a broker
 * would otherwise have to resolve by clicking. Contacts comes last, which is
 * where every conversation ends up. The icons keep the two apart as well:
 * Sparkles for the curated offer, the envelope for the mailing.
 */
const GROUPS: { label: string; pages: Page[] }[] = [
  {
    label: ui.navWork,
    pages: [
      { href: "/admin", label: ui.leads, icon: Inbox, exact: true },
      { href: "/admin/selections", label: ui.selectionsNav, icon: Sparkles },
      /*
       * VIP (2026-09-27): members' links, the page's words, the bank PDF.
       * In the top bar on a phone: the bottom one already holds the five
       * tabs that fit 360px, and this is visited when a payment arrives,
       * not every hour.
       */
      { href: "/admin/vip", label: "VIP", icon: Crown, phoneTopBar: true },
      {
        href: "/admin/offers",
        label: ui.offers,
        icon: Mail,
        phoneTopBar: true,
      },
      { href: "/admin/contacts", label: ui.contacts, icon: Users },
    ],
  },
  {
    label: ui.navSite,
    pages: [
      { href: "/admin/projects", label: ui.projects, icon: Building2 },
      { href: "/admin/assistant", label: "AI ასისტენტი", icon: MessageSquare, phoneHub: true },
      // Tour packages, brokers, partners and page text (2026-09-27): edited
      // when the offer changes, not daily, so on a phone they share the hub.
      { href: "/admin/tour", label: "ტური", icon: Plane, phoneHub: true },
      { href: "/admin/brokers", label: brokersUi.title, icon: UserRound, phoneHub: true },
      { href: "/admin/partners", label: partnersUi.title, icon: Handshake, phoneHub: true },
      { href: "/admin/pages", label: pagesUi.title, icon: FileText, phoneHub: true },
      { href: "/admin/settings", label: ui.settings, icon: Settings2 },
    ],
  },
];

const ALL_PAGES = GROUPS.flatMap((group) => group.pages);
const TAB_PAGES = ALL_PAGES.filter((page) => !page.phoneTopBar && !page.phoneHub);
/** The screens the hub lists, for `/admin/content`. */
export const HUB_PAGES = ALL_PAGES.filter((page) => page.phoneHub);
/*
 * The hub is a phone-only page: in the top bar here, absent from the sidebar
 * (which lists what it links to directly). Active on its own route and on
 * every route it links to, so the icon says where the broker is.
 */
const HUB: Page = { href: "/admin/content", label: contentUi.nav, icon: LayoutList };
const TOP_BAR_PAGES = [...ALL_PAGES.filter((page) => page.phoneTopBar), HUB];

function isActive(page: Page, pathname: string): boolean {
  if (page === HUB && HUB_PAGES.some((entry) => isActive(entry, pathname))) return true;
  return page.exact
    ? pathname === page.href
    : pathname === page.href || pathname.startsWith(`${page.href}/`);
}

export function AdminShell({ children, wide = false, workspace = false }: { children: ReactNode; wide?: boolean; workspace?: boolean }) {
  return (
    <AuthGate>
      <div className={cn("flex bg-surface-2", workspace ? "h-dvh overflow-hidden" : "min-h-dvh")}>
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <MobileBar />
          {/*
           * 64rem and generous padding. The complaint this answers is that
           * everything felt stuck together: the panel was laid out to fit as
           * much as possible on screen, when what a broker needs is to find
           * one thing on it quickly.
           */}
          {/* A chat keeps its composer on screen; other panel pages retain
              the roomy document layout and their normal page scrolling. */}
          <main className={cn("mx-auto w-full flex-1", workspace ? "min-h-0 overflow-hidden pb-14 lg:pb-0" : "px-4 pt-5 pb-24 sm:px-7 sm:py-7 lg:pb-7", wide ? "max-w-none" : "max-w-5xl")}>
            {children}
          </main>
        </div>

        <MobileTabs />
      </div>
    </AuthGate>
  );
}

/* -------------------------------- desktop --------------------------------- */

function Sidebar() {
  const pathname = usePathname();
  const { user, signOutNow } = useAuth();

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-rule bg-surface lg:flex">
      {/* Unlinked on purpose: a logo that quietly leaves the panel for the
          public site is worse than one that goes nowhere. */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <BrandMark className="size-7 shrink-0 text-brand-600" />
        <span className="flex flex-col leading-none">
          <span className="text-[0.82rem] font-semibold tracking-[0.14em] text-petrol">
            ADRESS
          </span>
          <span className="mt-1 text-[0.66rem] text-petrol/70">{ui.panel}</span>
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-2">
        {GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <span className="px-2.5 pb-1 text-[0.66rem] font-medium tracking-[0.12em] text-petrol/70 uppercase">
              {group.label}
            </span>
            {group.pages.map((page) => {
              const active = isActive(page, pathname);
              const Icon = page.icon;
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-[0.86rem] transition-colors",
                    active
                      ? "bg-brand-600/10 font-medium text-brand-700"
                      : "text-petrol/80 hover:bg-petrol/5 hover:text-petrol",
                  )}
                >
                  {/* The bar, not just a tint: at a glance the eye finds an
                      edge faster than it finds a slightly different ground. */}
                  {active && (
                    <span className="absolute top-2 bottom-2 -left-3 w-0.5 rounded-r bg-brand-600" />
                  )}
                  <Icon className="size-4 shrink-0" />
                  {page.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-rule p-3">
        {/* Which account is signed in matters in a shared office. */}
        {user?.email && (
          <p className="truncate px-2 pb-2 text-[0.72rem] text-petrol/70">
            {user.email}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void signOutNow()}
            className="inline-flex h-9 flex-1 items-center gap-2 rounded-lg px-2.5 text-[0.8rem] font-medium text-petrol/80 transition-colors hover:bg-petrol/5 hover:text-petrol"
          >
            <LogOut className="size-4 shrink-0" />
            {ui.signOut}
          </button>
          <ThemeToggle className="size-9 rounded-lg bg-surface-2" />
        </div>
      </div>
    </aside>
  );
}

/* --------------------------------- mobile --------------------------------- */

/**
 * Below lg the rail becomes a bottom bar, which is where a thumb is.
 *
 * Labelled icons rather than a menu button: the whole reason the old layout
 * failed was that the map was behind a click, and moving that click to a
 * different corner would not have fixed it.
 *
 * Five of them, and the sixth section - the email mailing - is an envelope in
 * the top bar instead. Six labels were measured and do not fit a phone: at
 * 360px each column gets 60px, and "პარამეტრები" alone needs 71, so the words
 * ran into each other. The mailing is the screen least used from a phone - a
 * broker on the move writes on WhatsApp, which is the tab beside requests -
 * and an envelope on screen is still on the map, not behind a click.
 *
 * Five labels fit, measured too, but only just: "შეთავაზებები" is 75px at the
 * desktop size. So below 390px the type steps down to 0.6rem, which leaves at
 * least 5px between labels at 360px, and each label may truncate rather than
 * overflow on the rare phone narrower than that.
 */
function MobileTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label={ui.panel}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {TAB_PAGES.map((page) => {
        const active = isActive(page, pathname);
        const Icon = page.icon;
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[0.6rem] transition-colors min-[390px]:text-[0.64rem]",
              active ? "font-medium text-brand-700" : "text-petrol/70",
            )}
          >
            <Icon className="size-[1.15rem]" />
            <span className="max-w-full truncate">{page.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The small top bar that carries the account controls on a phone - and the
 * one section that does not fit the bottom bar (the email mailing), marked
 * when it is the page open, the same way a tab is.
 */
function MobileBar() {
  const pathname = usePathname();
  const { user, signOutNow } = useAuth();

  return (
    <div className="sticky top-0 z-30 flex h-13 shrink-0 items-center gap-2.5 border-b border-rule bg-surface px-4 lg:hidden">
      <BrandMark className="size-6 shrink-0 text-brand-600" />
      <span className="text-[0.78rem] font-semibold tracking-[0.14em] text-petrol">
        ADRESS
      </span>

      <div className="ml-auto flex items-center gap-2">
        {user?.email && (
          <span className="hidden max-w-44 truncate text-[0.72rem] text-petrol/70 sm:block">
            {user.email}
          </span>
        )}
        {TOP_BAR_PAGES.map((page) => {
          const active = isActive(page, pathname);
          const Icon = page.icon;
          return (
            <Link
              key={page.href}
              href={page.href}
              aria-label={page.label}
              title={page.label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-md transition-colors",
                active
                  ? "bg-brand-600/10 text-brand-700"
                  : "text-petrol/80 hover:bg-petrol/5 hover:text-petrol",
              )}
            >
              <Icon className="size-4" />
            </Link>
          );
        })}
        <ThemeToggle className="size-8 rounded-md bg-surface-2" />
        <button
          type="button"
          onClick={() => void signOutNow()}
          aria-label={ui.signOut}
          title={ui.signOut}
          className="inline-flex size-8 items-center justify-center rounded-md text-petrol/80 transition-colors hover:bg-petrol/5 hover:text-petrol"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}
