"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { useSettings } from "@/components/site/settings-context";
import { dict, fill } from "@/lib/dictionary";
import { leadProjectOf, leadUnitOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import type { Project, UnitPlan } from "@/lib/data";

/** Clears the masthead before docking. */
const SHOW_AFTER = 520;
/** Steps aside rather than covering the footer's own contact block. */
const FOOT_ROOM = 220;

/**
 * The docked enquiry bar.
 *
 * It takes the selected floor plan as a prop rather than owning it, so the
 * WhatsApp message names the apartment the visitor is actually looking at —
 * choosing another card above rewrites the message underneath. That is the
 * whole point of it: an enquiry that arrives already saying which apartment,
 * in which project, at what size, in the visitor's own language.
 */
export function ContactBar({
  project,
  plan,
}: {
  project: Project;
  plan: UnitPlan;
}) {
  const { t, locale } = useLocale();
  const captureLead = useLeadCapture();
  const { settings, tel, wa, gel } = useSettings();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const atBottom =
        y + window.innerHeight >= document.body.scrollHeight - FOOT_ROOM;
      setVisible(y > SHOW_AFTER && !atBottom);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const unitLabel = t(plan.name);

  // Kept unencoded so the lead record stores the same sentence the broker is
  // about to read in WhatsApp, rather than a percent-escaped URL.
  //
  // `soldOut` only reaches here when every apartment in the project is sold -
  // otherwise ProjectDetail never hands a sold one over - and then the bar
  // asks what the card would: whether there is something like it.
  const sold = plan.soldOut;
  const enquiryText = fill(
    t(sold ? dict.detail.soldEnquiry : dict.detail.unitEnquiry),
    {
      project: project.name,
      location: t(project.location),
      unit: unitLabel,
      area: plan.areaSqm,
    },
  );
  const enquiry = wa(enquiryText);

  /** Both buttons record the exact unit shown in the bar at the time. */
  const capture = (channel: "whatsapp" | "call") =>
    captureLead({
      channel,
      placement: "enquiry_bar",
      project: leadProjectOf(project, locale),
      unit: leadUnitOf(plan, locale),
      message: channel === "whatsapp" ? enquiryText : null,
    });

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: "115%" }}
          animate={{ y: 0 }}
          exit={{ y: "115%" }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-surface/92 backdrop-blur-xl"
        >
          <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-5 py-3 sm:gap-5 sm:px-6 sm:py-3.5">
            {/* Context for the two buttons. Below sm the buttons need the
                whole width, and the visitor can see the page anyway. */}
            <div className="hidden min-w-0 flex-1 sm:block">
              <p className="truncate text-[0.75rem] text-petrol/70">
                {project.name} · {unitLabel} · {plan.areaSqm} m²
              </p>
              {sold ? (
                <p className="eyebrow mt-2 text-petrol">
                  {t(plan.boardPlan ? dict.card.noAvailability : dict.detail.planSold)}
                </p>
              ) : (
                <p className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-display text-[1.25rem] leading-none text-petrol tabular-nums">
                    {plan.priceFromUsd > 0 ? `$${formatAmount(plan.priceFromUsd)}` : t(dict.card.priceOnRequest)}
                  </span>
                  <span className="text-[0.8rem] leading-none text-petrol/70 tabular-nums">
                    {plan.priceFromUsd > 0 ? `≈ ₾${formatAmount(gel(plan.priceFromUsd))}` : ""}
                  </span>
                </p>
              )}
            </div>

            <a
              href={tel}
              onClick={() => capture("call")}
              className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl border border-rule px-4 py-3 text-[0.82rem] font-medium text-petrol transition-colors duration-300 hover:border-petrol/30 hover:bg-petrol/[0.04] sm:flex-none sm:px-6"
            >
              <Phone className="size-4 shrink-0" />
              <span className="truncate">{settings.phoneDisplay}</span>
            </a>

            <a
              href={enquiry}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => capture("whatsapp")}
              className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-4 py-3 text-[0.82rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 sm:flex-none sm:px-7"
            >
              <WhatsAppIcon className="size-4 shrink-0" />
              <span className="truncate">{t(dict.detail.ctaButton)}</span>
            </a>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
