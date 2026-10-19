"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Menu, Phone, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "./theme-toggle";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";
import { dict } from "@/lib/dictionary";
import { locales, localeMeta, localizePath } from "@/lib/i18n";
import { nav } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useRememberedVipLink } from "@/lib/vip-device";

/**
 * Whether a nav href is the page being viewed, or an ancestor of it.
 *
 * The prefix test is what marks Projects while a visitor is reading
 * `/ka/projects/vake-signature`: a project page is inside the catalogue, and a
 * bar that forgets where you are on the third click is worse than one that
 * never showed it. The boundary check keeps `/ka/projects` from claiming a
 * hypothetical `/ka/projects-archive`.
 */
function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { settings, tel, wa } = useSettings();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const vipLink = useRememberedVipLink();
  /** A remembered member's VIP item opens their collection, not the public page. */
  const entry = (item: (typeof nav)[number]) => item.href === "/vip" && vipLink
    ? { href: `/${locale}/vip/${vipLink}`, label: dict.nav.myVip } : { href: `/${locale}${item.href}`, label: item.label };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock the page behind the mobile overlay.
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = t(dict.contact.enquiry);
  const whatsappHref = wa(enquiryText);

  /** The bar and the overlay menu share one pair of buttons, one placement. */
  const capture = (channel: "whatsapp" | "call") =>
    captureLead({
      channel,
      placement: "header",
      message: channel === "whatsapp" ? enquiryText : null,
    });

  return (
    <>
      <header
        // The one fixed reference point while the page slides underneath it.
        style={{ viewTransitionName: "site-header" }}
        className={cn(
          "fixed inset-x-0 top-0 z-50 border-b border-rule bg-ivory/85 backdrop-blur-md transition-shadow duration-500",
          scrolled && "shadow-[0_14px_34px_-24px_rgba(40,28,18,0.35)]",
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3.5 sm:gap-6 sm:px-6">
          <Logo markSize={38} />

          {/*
           * Four items since the About page (2026-09-26), and at 1024px the
           * Georgian labels broke onto two lines each - "VIP ტური" and
           * "ჩვენ შესახებ" stacked, the bar doubled in height. Labels never
           * wrap now, and the room comes from the band where the bar is
           * tightest: 20px between items and an icon-only WhatsApp button
           * from lg to xl, the full label again from 1280px up.
           *
           * Six since Why Georgia (2026-09-27), and at 1024px the Georgian
           * bar ran 136px past the window, the theme toggle and WhatsApp off
           * screen. The language switcher gave the room back: in the same
           * lg-to-xl band it folds into a menu (`LocaleMenu`), the five
           * pills again from 1280px up. On smaller screens the same compact
           * menu stays in the bar beside the burger, so changing language
           * does not require opening the navigation overlay.
           */}
          <nav className="hidden items-center gap-5 lg:flex xl:gap-7">
            {nav.map((item) => {
              const { href, label } = entry(item);
              const active = isActive(pathname, href);

              /*
               * The accented item is a bordered pill rather than a filled
               * button: the WhatsApp button two slots to its right is already
               * the one solid brand block in the bar, and a second would make
               * the header argue with itself about where to click.
               */
              if (item.accent) {
                return (
                  <Link
                    key={item.href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-xl border px-4 py-2 text-[0.82rem] tracking-[0.06em] whitespace-nowrap transition-colors duration-300",
                      active
                        ? "border-brand-600 bg-brand-600/10 text-brand-700"
                        : "border-brand-600/35 text-brand-700 hover:border-brand-600 hover:bg-brand-600/[0.07]",
                    )}
                  >
                    {t(label)}
                  </Link>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative text-[0.82rem] tracking-[0.06em] whitespace-nowrap transition-colors duration-300",
                    active ? "text-petrol" : "text-petrol/80 hover:text-petrol",
                  )}
                >
                  {t(label)}
                  {/* The rule is drawn for the page you are on and animated in
                      on hover for the ones you are not. */}
                  <span
                    className={cn(
                      "absolute -bottom-1.5 left-0 h-px bg-brand-600 transition-all duration-400",
                      active ? "w-full" : "w-0 group-hover:w-full",
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* The full switcher needs the widest bar. On a narrow phone the
                theme control remains in the overlay to leave room for the
                language menu beside the burger. */}
            <ThemeToggle className="hidden sm:inline-flex" />

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => capture("whatsapp")}
              className="hidden items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[0.8rem] font-medium tracking-[0.03em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:inline-flex"
            >
              <WhatsAppIcon className="size-4" />
              {/* Hidden from sight, not from a screen reader, in the one band
                  where the bar needs the room - see the note on the nav. */}
              <span className="lg:sr-only xl:not-sr-only">WhatsApp</span>
            </a>

            <LocaleMenu className="xl:hidden" />
            <LocaleSwitcher className="hidden xl:flex" />

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t(dict.header.openMenu)}
              className="inline-flex size-10 items-center justify-center rounded-xl border border-rule text-petrol/85 transition-colors hover:border-petrol/30 hover:text-petrol lg:hidden"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-60 bg-ivory/97 backdrop-blur-xl lg:hidden"
          >
            <div className="flex h-full flex-col overflow-y-auto px-5 pt-3.5 pb-10 sm:px-6">
              <div className="flex items-center justify-between">
                <Logo markSize={38} />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={t(dict.header.closeMenu)}
                  className="inline-flex size-10 items-center justify-center rounded-xl border border-rule text-petrol/85 transition-colors hover:border-petrol/30 hover:text-petrol"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Language first: at the foot of a phone-height menu it sat
                  below the fold, and nothing said to scroll for it. */}
              <div className="mt-8 flex items-center gap-3">
                <LocaleSwitcher className="w-full justify-between" />
                <ThemeToggle className="size-11 shrink-0" />
              </div>

              {/* `Link` rather than a bare anchor now that these are routes:
                  the overlay closes and the page transitions, instead of the
                  browser reloading the document from the network. */}
              <nav className="mt-6 flex flex-col gap-1">
                {nav.map((item, i) => {
                  const { href, label } = entry(item);
                  const active = isActive(pathname, href);

                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 * i + 0.1, duration: 0.45 }}
                    >
                      <Link
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center justify-between gap-4 border-b border-rule py-5 font-display text-[1.75rem] transition-colors hover:text-brand-600 sm:text-3xl",
                          item.accent || active ? "text-brand-700" : "text-petrol",
                        )}
                      >
                        {t(label)}
                        {active && (
                          <span className="size-1.5 shrink-0 rounded-full bg-brand-600" />
                        )}
                      </Link>
                    </motion.div>
                  );
                })}
              </nav>

              <div className="mt-auto space-y-4 pt-10">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => capture("whatsapp")}
                  className="flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-5 py-4 font-medium text-on-brand"
                >
                  <WhatsAppIcon className="size-5" />
                  {t(dict.header.whatsappConsult)}
                </a>
                <a
                  href={tel}
                  onClick={() => capture("call")}
                  className="flex items-center justify-center gap-2.5 rounded-xl border border-rule px-5 py-4 text-petrol/90"
                >
                  <Phone className="size-4" />
                  {settings.phoneDisplay}
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * The switcher folded into one button where the bar has no room for five
 * pills (see the note on the nav). Closes on a choice, on Escape and on a
 * click anywhere else.
 */
function LocaleMenu({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`${t(dict.header.language)}: ${localeMeta[locale].endonym}`}
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-rule px-2.5 text-[0.7rem] font-medium tracking-[0.1em] text-petrol transition-colors hover:border-petrol/30 sm:px-3"
      >
        {localeMeta[locale].label}
        <ChevronDown className={cn("size-3.5 text-petrol/70 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute right-0 z-10 mt-2 flex min-w-40 flex-col rounded-xl border border-rule bg-ivory p-1 shadow-[0_14px_34px_-18px_rgba(40,28,18,0.35)]">
          {locales.map((code) => (
            <a
              key={code}
              href={localizePath(pathname, code)}
              hrefLang={localeMeta[code].htmlLang}
              aria-current={code === locale ? "true" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between gap-4 rounded-lg px-3 py-2 text-[0.8rem] transition-colors",
                code === locale ? "bg-petrol/8 text-petrol" : "text-petrol/80 hover:bg-petrol/5 hover:text-petrol",
              )}
            >
              {localeMeta[code].endonym}
              <span className="text-[0.68rem] font-medium tracking-[0.1em] text-petrol/70">
                {localeMeta[code].label}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Switching language is a navigation to the same page under another locale.
 *
 * A plain anchor, not `Link`, here and in `LocaleMenu`. Each locale has its
 * own root layout (`app/[locale]/layout.tsx` renders `<html lang>`), so the
 * switch is a full document load either way; through the client router it
 * also depended on the tab's JavaScript matching the live deployment. After
 * five deploys in one evening (2026-10-07) phones holding an older tab
 * dropped the tap silently, and the language never changed until a reload.
 */
function LocaleSwitcher({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t(dict.header.language)}
      className={cn(
        "flex items-center gap-0.5 rounded-xl border border-rule p-0.5",
        className,
      )}
    >
      {locales.map((code) => {
        const active = code === locale;
        return (
          <a
            key={code}
            href={localizePath(pathname, code)}
            hrefLang={localeMeta[code].htmlLang}
            aria-current={active ? "true" : undefined}
            title={localeMeta[code].endonym}
            className={cn(
              "relative rounded-lg px-2.5 py-1.5 text-[0.7rem] font-medium tracking-[0.1em] transition-colors duration-300",
              active ? "text-petrol" : "text-petrol/70 hover:text-petrol",
            )}
          >
            {active && (
              <motion.span
                layoutId="locale-pill"
                transition={{ type: "spring", stiffness: 400, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-petrol/8"
              />
            )}
            <span className="relative">{localeMeta[code].label}</span>
          </a>
        );
      })}
    </div>
  );
}
