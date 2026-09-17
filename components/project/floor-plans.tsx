"use client";

import { motion } from "motion/react";
import { ArrowUpRight, Info } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLocale } from "@/components/site/locale-context";
import { useLeadCapture } from "@/components/site/use-lead-capture";
import { useSettings } from "@/components/site/settings-context";
import { dict, fill } from "@/lib/dictionary";
import { leadProjectOf, leadUnitOf } from "@/lib/leads";
import { formatAmount } from "@/lib/utils";
import {
  PLAN_GRID,
  cityLabels,
  planLayouts,
  roomLabels,
  unitTypeLabels,
  type PlanRoom,
  type Project,
} from "@/lib/data";
import { cn } from "@/lib/utils";

export function FloorPlans({
  project,
  activeIndex,
  onSelect,
}: {
  project: Project;
  /** Owned by ProjectDetail, which also feeds the docked enquiry bar. */
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const { t } = useLocale();
  const captureLead = useLeadCapture();
  const { wa, gel } = useSettings();

  const plan = project.plans[activeIndex];
  const unitLabel = t(unitTypeLabels[plan.type]);

  // Unencoded, so the stored lead reads as the sentence the broker receives.
  const enquiryText = fill(t(dict.detail.unitEnquiry), {
    project: project.name,
    city: t(cityLabels[project.city]),
    unit: unitLabel,
    area: plan.areaSqm,
  });
  const enquiry = wa(enquiryText);

  return (
    <div>
      <div
        role="tablist"
        aria-label={t(dict.detail.plansHeading)}
        className="flex flex-wrap gap-2"
      >
        {project.plans.map((item, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={item.type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(index)}
              className={cn(
                "relative rounded-xl border px-4 py-2.5 text-[0.82rem] transition-colors duration-300",
                active
                  ? "border-brand-600/45 text-brand-700"
                  : "border-rule text-petrol/75 hover:border-petrol/30 hover:text-petrol/90",
              )}
            >
              {active && (
                <motion.span
                  layoutId="plan-tab"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-brand-600/12"
                />
              )}
              <span className="relative">{t(unitTypeLabels[item.type])}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
        <FloorPlanDiagram type={plan.type} key={plan.type} />

        <div className="flex flex-col">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-rule bg-rule">
            <div className="bg-surface px-5 py-6">
              <dt className="eyebrow text-petrol/70">
                {t(dict.detail.planArea)}
              </dt>
              <dd className="mt-3 font-display text-2xl text-petrol">
                {plan.areaSqm} m²
              </dd>
            </div>
            <div className="bg-surface px-5 py-6">
              <dt className="eyebrow text-petrol/70">
                {t(dict.card.startingPrice)}
              </dt>
              <dd className="mt-3 font-display text-2xl text-petrol">
                ${formatAmount(plan.priceFromUsd)}
              </dd>
              <dd className="mt-1.5 text-[0.8rem] text-petrol/70">
                ≈ ₾{formatAmount(gel(plan.priceFromUsd))}
              </dd>
            </div>
          </dl>

          <p className="mt-5 flex items-start gap-2.5 text-[0.78rem] leading-relaxed text-petrol/70">
            <Info className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
            {t(dict.detail.plansNote)}
          </p>

          <div className="pt-10">
            <h3 className="font-display text-lg leading-snug text-petrol">
              {t(dict.detail.ctaHeading)}
            </h3>
            <p className="mt-2.5 text-[0.85rem] leading-relaxed text-petrol/70">
              {t(dict.detail.ctaBody)}
            </p>
            <a
              href={enquiry}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                captureLead({
                  channel: "whatsapp",
                  placement: "floor_plans",
                  project: leadProjectOf(project),
                  unit: leadUnitOf(plan),
                  message: enquiryText,
                })
              }
              className="group mt-5 inline-flex items-center gap-3 rounded-xl bg-brand-600 px-6 py-3.5 text-[0.85rem] font-medium tracking-[0.03em] text-on-brand transition-colors duration-300 hover:bg-brand-700"
            >
              <WhatsAppIcon className="size-4 shrink-0" />
              {t(dict.detail.ctaButton)} · {unitLabel}
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Fill and stroke per zone: day rooms warm, sleeping neutral, outdoor dashed. */
function roomStyle(key: PlanRoom["key"]) {
  if (key === "living" || key === "kitchen") {
    return { fill: "rgba(193,94,54,0.14)", stroke: "rgba(193,94,54,0.42)" };
  }
  if (key === "master" || key === "bedroom") {
    return { fill: "rgba(14,58,62,0.07)", stroke: "rgba(14,58,62,0.30)" };
  }
  if (key === "balcony" || key === "terrace") {
    return { fill: "none", stroke: "rgba(14,58,62,0.32)", dashed: true };
  }
  return { fill: "rgba(14,58,62,0.045)", stroke: "rgba(14,58,62,0.22)" };
}

/**
 * Schematic only — rooms are rectangles on a fixed grid. Labels are HTML
 * layered over the SVG so they wrap and use the page font instead of <text>.
 */
function FloorPlanDiagram({ type }: { type: Project["plans"][number]["type"] }) {
  const { t } = useLocale();
  const rooms = planLayouts[type];
  const { width, height } = PLAN_GRID;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full overflow-hidden rounded-2xl border border-rule bg-surface p-4 sm:p-6"
    >
      <div
        className="relative w-full"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <svg
          viewBox={`-0.6 -0.6 ${width + 1.2} ${height + 1.2}`}
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          {rooms.map((room, index) => {
            const style = roomStyle(room.key);
            return (
              <rect
                key={`${room.key}-${index}`}
                x={room.x}
                y={room.y}
                width={room.w}
                height={room.h}
                rx={1.2}
                fill={style.fill}
                stroke={style.stroke}
                strokeWidth={0.45}
                strokeDasharray={style.dashed ? "2 1.6" : undefined}
              />
            );
          })}
        </svg>

        {rooms.map((room, index) => (
          <span
            key={`${room.key}-${index}-label`}
            className="absolute -translate-x-1/2 -translate-y-1/2 px-1 text-center text-[0.55rem] leading-tight text-petrol/75 sm:text-[0.68rem]"
            style={{
              left: `${room.x + room.w / 2}%`,
              top: `${((room.y + room.h / 2) / height) * 100}%`,
              width: `${room.w}%`,
            }}
          >
            {t(roomLabels[room.key])}
          </span>
        ))}
      </div>
    </motion.div>
  );
}
