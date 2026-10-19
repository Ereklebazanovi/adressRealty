"use client";

import { useEffect } from "react";
import { forgetVipLink, rememberVipLink } from "@/lib/vip-device";
import { useLocale } from "@/components/site/locale-context";
import { useSettings } from "@/components/site/settings-context";
import { ProjectCard } from "@/components/site/project-card";
import { ViewBeacon } from "@/components/selection/view-beacon";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { Reveal } from "@/components/ui/reveal";
import { BrokerCard } from "@/components/site/broker-card";
import { useBrokers } from "@/components/site/brokers-context";
import type { Project } from "@/lib/data";
import { dict, fill } from "@/lib/dictionary";

/**
 * A member's personal link, `/[locale]/vip/{id}`: the whole VIP collection,
 * unblurred, as ordinary project cards that open ordinary (noindex) project
 * pages.
 *
 * Nothing is chosen per member. The link opens the collection as it stands
 * today, so the office marks a project VIP once and every member sees it on
 * their next visit - which is the "new projects are added automatically" the
 * public page promises.
 */
export function VipMemberView({
  id,
  recipientName,
  managerId,
  projects,
}: {
  id: string;
  recipientName: string;
  managerId: string | null;
  projects: Project[];
}) {
  const { t, locale } = useLocale();
  const { wa } = useSettings();
  // The member's personal manager, by name and face (the user, 2026-10-19).
  // The button still writes to the office's WhatsApp, as every contact route
  // does, and names the manager so the right person answers.
  const manager = useBrokers().find((broker) => broker.id === managerId);
  useEffect(() => rememberVipLink(id), [id]);

  return (
    <>
      <section className="border-b border-rule bg-surface-2 pt-24 sm:pt-28">
        <div className="mx-auto w-full max-w-7xl px-5 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-16">
          <p className="eyebrow text-brand-600">{t(dict.vip.personalEyebrow)}</p>
          <h1 className="mt-6 max-w-3xl font-display text-[2rem] leading-[1.14] font-medium tracking-[-0.015em] text-balance text-petrol sm:text-[2.6rem] lg:text-[3rem]">
            {recipientName
              ? fill(t(dict.vip.personalTitle), { name: recipientName })
              : t(dict.vip.personalTitleAnon)}
          </h1>
          <p className="mt-6 max-w-2xl text-[0.98rem] leading-[1.75] text-petrol/80">
            {t(dict.vip.personalLead)}
          </p>
          {manager ? (
            <div className="mt-8 max-w-md">
              <p className="text-[0.72rem] tracking-[0.08em] text-petrol/70 uppercase">{t(dict.vip.managerTitle)}</p>
              <BrokerCard broker={manager} className="mt-3" />
              <a
                href={wa(fill(t(dict.vip.managerAsk), { member: recipientName ? `, ${recipientName}` : "", manager: t(manager.name) }))}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2.5 rounded-xl bg-brand-600 px-6 py-3.5 text-[0.86rem] font-medium text-on-brand transition-colors duration-300 hover:bg-brand-700"
              >
                <WhatsAppIcon className="size-4" />
                {fill(t(dict.vip.managerWrite), { name: t(manager.name) })}
              </a>
            </div>
          ) : (
            <a
              href={wa(t(dict.vip.managerMessage))}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2.5 rounded-xl bg-brand-600 px-6 py-3.5 text-[0.86rem] font-medium text-on-brand transition-colors duration-300 hover:bg-brand-700"
            >
              <WhatsAppIcon className="size-4" />
              {t(dict.vip.managerCta)}
            </a>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-6 sm:py-16">
        {projects.length > 0 ? (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-3">
            {projects.map((project, index) => (
              <Reveal key={project.slug} delay={index % 3}>
                <ProjectCard project={project} eager={index < 3} detailHref={`/${locale}/vip/${id}/projects/${project.slug}`} />
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="max-w-xl rounded-2xl border border-rule bg-surface px-6 py-5 text-[0.92rem] leading-relaxed text-petrol/80">
            {t(dict.vip.personalEmpty)}
          </p>
        )}
      </section>

      <ViewBeacon id={id} endpoint={`/api/vip-access/${id}/view`} />
    </>
  );
}

/** A link the office revoked: said plainly, with the way back to a person. */
export function VipRevokedView() {
  const { t } = useLocale();
  const { wa } = useSettings();
  useEffect(() => forgetVipLink(), []);
  return (
    <section className="flex flex-1 items-center pt-24 sm:pt-28">
      <div className="mx-auto w-full max-w-2xl px-5 py-20 text-center sm:px-6 lg:py-28">
        <span className="eyebrow text-brand-600">{t(dict.vip.personalEyebrow)}</span>
        <h1 className="mt-6 font-display text-[2rem] leading-[1.14] font-medium text-balance text-petrol sm:text-[2.6rem]">
          {t(dict.vip.revokedTitle)}
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[0.95rem] leading-[1.75] text-petrol/80">
          {t(dict.vip.revokedText)}
        </p>
        <a
          href={wa(t(dict.vip.managerMessage))}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-9 inline-flex items-center gap-2.5 rounded-xl bg-brand-600 px-6 py-3.5 text-[0.86rem] font-medium text-on-brand transition-colors duration-300 hover:bg-brand-700"
        >
          <WhatsAppIcon className="size-4" />
          {t(dict.vip.managerCta)}
        </a>
      </div>
    </section>
  );
}
