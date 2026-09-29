"use client";

import Link from "next/link";
import {
  ArrowUpRight, BriefcaseBusiness, Building2, Camera, ChevronRight, Crown,
  MapPinned, Music2, Phone, Plane, PlayCircle, UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict, fill } from "@/lib/dictionary";
import { locales, localeMeta } from "@/lib/i18n";
import { formatAmount } from "@/lib/utils";
import { useLeadCapture } from "./use-lead-capture";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";

type HubProject = { slug: string; name: string; location: string; priceUsd: number };

/**
 * The social-bio page is intentionally one route rather than another menu.
 * It gives a phone visitor the office, the two products and today's public
 * portfolio without a carousel or modal between the tap and its destination.
 */
export function LinksHub({ projects }: { projects: HubProject[] }) {
  const { locale, t } = useLocale();
  const { settings, tel, wa } = useSettings();
  const capture = useLeadCapture();
  const track = (label: string, channel: "navigation" | "whatsapp" | "call" = "navigation", project?: HubProject) =>
    capture({
      channel,
      placement: "links",
      message: `ბმულების გვერდი: ${label}`,
      ...(project ? { project: { slug: project.slug, name: project.name, location: project.location } } : {}),
    });

  const socials = [
    { name: "Instagram", href: settings.instagramUrl, icon: Camera },
    { name: "Facebook", href: settings.facebookUrl, icon: UsersRound },
    { name: "TikTok", href: settings.tiktokUrl, icon: Music2 },
    { name: "YouTube", href: settings.youtubeUrl, icon: PlayCircle },
    { name: "LinkedIn", href: settings.linkedinUrl, icon: BriefcaseBusiness },
  ].filter((social) => social.href);

  return (
    <main className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-ivory px-4 pb-12 pt-7 sm:px-6 sm:pt-12">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-linear-to-b from-brand-600/8 to-transparent" />
      <div className="relative mx-auto w-full max-w-xl">
        <div className="flex items-start justify-between gap-3">
          <Logo markSize={44} onClick={() => track("მთავარი")} />
          <div className="flex flex-wrap justify-end gap-1" aria-label={t(dict.links.language)}>
            {locales.map((code) => (
              <Link
                key={code}
                href={`/${code}/links`}
                onClick={() => track(`ენა ${code.toUpperCase()}`)}
                aria-current={code === locale ? "page" : undefined}
                className={`rounded-full border px-2 py-1.5 text-[0.67rem] font-semibold tracking-wide transition-colors ${
                  code === locale
                    ? "border-brand-600 bg-brand-600/10 text-brand-700"
                    : "border-rule bg-surface text-petrol/70 hover:border-brand-600 hover:text-petrol"
                }`}
                title={localeMeta[code].endonym}
              >
                {localeMeta[code].label}
              </Link>
            ))}
          </div>
        </div>

        <header className="mt-11 border-b border-rule pb-7 sm:mt-14">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.19em] text-brand-700">{t(dict.links.eyebrow)}</p>
          <h1 className="mt-3 max-w-[30rem] font-display text-[2.15rem] leading-[1.12] font-medium text-petrol sm:text-[2.9rem]">
            {t(dict.links.title)}
          </h1>
          <p className="mt-3 max-w-md text-[0.86rem] leading-relaxed text-petrol/80">{t(dict.links.intro)}</p>
        </header>

        <div className="mt-6 grid gap-2.5">
          <a
            href={wa(t(dict.contact.enquiry))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("WhatsApp", "whatsapp")}
            className="group flex min-h-14 items-center gap-4 rounded-xl bg-brand-600 px-4 text-on-brand transition-transform hover:-translate-y-0.5 hover:bg-brand-700"
          >
            <WhatsAppIcon className="size-5 shrink-0" />
            <span className="flex-1 text-[0.91rem] font-semibold">{t(dict.links.whatsapp)}</span>
            <ArrowUpRight className="size-4 shrink-0" />
          </a>
          <a href={tel} onClick={() => track("ზარი", "call")} className="group flex min-h-14 items-center gap-4 rounded-xl border border-rule bg-surface px-4 text-petrol transition-colors hover:border-brand-600">
            <Phone className="size-5 shrink-0 text-brand-700" />
            <span className="flex-1 text-[0.91rem] font-semibold">{t(dict.links.call)}</span>
            <ChevronRight className="size-4 shrink-0 text-petrol/70" />
          </a>
          <div className="grid grid-cols-2 gap-2.5">
            <HubLink href={`/${locale}/vip`} onClick={() => track("VIP")} icon={Crown} label={t(dict.links.vip)} />
            <HubLink href={`/${locale}/tour`} onClick={() => track("ტური")} icon={Plane} label={t(dict.links.tour)} />
          </div>
          <HubLink href={`/${locale}/projects`} onClick={() => track("ყველა პროექტი")} icon={Building2} label={t(dict.links.allProjects)} />
        </div>

        {projects.length > 0 && (
          <section className="mt-9" aria-labelledby="hub-projects">
            <h2 id="hub-projects" className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-petrol/70">{t(dict.links.projects)}</h2>
            <div className="overflow-hidden rounded-xl border border-rule bg-surface">
              {projects.map((project) => (
                <Link
                  key={project.slug}
                  href={`/${locale}/projects/${project.slug}`}
                  onClick={() => track(project.name, "navigation", project)}
                  className="flex min-h-16 items-center gap-3 border-b border-rule-soft px-4 py-3 transition-colors last:border-b-0 hover:bg-surface-2"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-600/10 text-brand-700"><Building2 className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.85rem] font-semibold text-petrol">{project.name}</span>
                    <span className="mt-0.5 block truncate text-[0.73rem] text-petrol/70">
                      {project.location} · {project.priceUsd > 0 ? fill(t(dict.links.from), { price: formatAmount(project.priceUsd) }) : t(dict.card.priceOnRequest)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-petrol/70" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <HubLink href={`/${locale}/about`} onClick={() => track("ჩვენ შესახებ")} icon={Building2} label={t(dict.nav.about)} />
          <HubLink href={`/${locale}/why-georgia`} onClick={() => track("რატომ საქართველო")} icon={MapPinned} label={t(dict.nav.whyGeorgia)} />
        </div>

        {socials.length > 0 && (
          <section className="mt-9" aria-labelledby="hub-social">
            <h2 id="hub-social" className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-petrol/70">{t(dict.links.social)}</h2>
            <div className="flex flex-wrap gap-2">
              {socials.map(({ name, href, icon: Icon }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" onClick={() => track(name)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-rule bg-surface px-3.5 text-[0.77rem] font-medium text-petrol transition-colors hover:border-brand-600">
                  <Icon className="size-4 text-brand-700" />{name}<ArrowUpRight className="size-3.5 text-petrol/70" />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function HubLink({ href, label, icon: Icon, onClick }: {
  href: string;
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className="group flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border border-rule bg-surface px-3.5 text-petrol transition-colors hover:border-brand-600 hover:bg-surface-2">
      <Icon className="size-4 shrink-0 text-brand-700" />
      <span className="min-w-0 flex-1 text-[0.82rem] leading-snug font-semibold">{label}</span>
      <ChevronRight className="size-3.5 shrink-0 text-petrol/70" />
    </Link>
  );
}
