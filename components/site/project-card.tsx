import Image from "next/image";
import { ArrowUpRight, CalendarDays, TrendingUp } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { site } from "@/lib/site";
import { formatAmount } from "@/lib/utils";
import type { Project } from "@/lib/data";

export function ProjectCard({ project }: { project: Project }) {
  const enquiry = `${site.whatsapp}?text=${encodeURIComponent(
    `გამარჯობა! დამაინტერესა პროექტი "${project.name}" (${project.cityLabel}). შეგიძლიათ გამომიგზავნოთ დეტალები და თავისუფალი ლოტები?`,
  )}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 transition-all duration-500 hover:border-white/20 hover:shadow-[0_32px_70px_-32px_rgba(0,0,0,0.95)]">
      <div className="relative aspect-4/5 overflow-hidden">
        <Image
          src={project.image}
          alt={project.imageAlt}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/25 to-ink-950/45" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-ink-950/55 px-3 py-1.5 text-[0.68rem] tracking-[0.08em] text-white/80 backdrop-blur-md">
            <span
              className={
                project.status === "construction"
                  ? "size-1.5 rounded-full bg-brand-400"
                  : "size-1.5 rounded-full bg-white/70"
              }
            />
            {project.statusLabel}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/15 px-3 py-1.5 text-[0.68rem] font-medium tracking-[0.04em] text-brand-100 backdrop-blur-md">
            <TrendingUp className="size-3" />
            ROI {project.roi}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="eyebrow text-white/45">{project.developer}</p>
          <h3 className="mt-2.5 font-display text-2xl leading-tight text-white">
            {project.name}
          </h3>
          <p className="mt-2 text-[0.8rem] text-white/55">
            {project.cityLabel} · {project.district}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div>
          <span className="eyebrow text-white/35">საწყისი ფასი</span>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[1.6rem] leading-none text-white">
              ${formatAmount(project.priceUsd)}
            </span>
            <span className="text-[0.85rem] text-white/45">
              ≈ ₾{formatAmount(project.priceGel)}
            </span>
          </div>
          <p className="mt-2 text-[0.75rem] text-white/35">
            ${formatAmount(project.pricePerSqmUsd)} / მ²-დან
          </p>
        </div>

        <div className="my-5 h-px bg-white/8" />

        <div className="flex flex-wrap gap-1.5">
          {project.unitTypes.map((type) => (
            <span
              key={type}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-[0.72rem] text-white/60"
            >
              {type}
            </span>
          ))}
        </div>

        <p className="mt-4 flex items-start gap-2 text-[0.78rem] leading-relaxed text-white/45">
          <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-brand-400/80" />
          <span>
            <span className="text-white/65">{project.delivery}</span>
            <span className="mt-1 block">{project.highlight}</span>
          </span>
        </p>

        <a
          href={enquiry}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-white/12 px-4 py-3.5 text-[0.82rem] text-white/85 transition-all duration-300 hover:border-brand-500/50 hover:bg-brand-500/10 hover:text-white"
        >
          <span className="inline-flex items-center gap-2.5">
            <WhatsAppIcon className="size-4 text-brand-300" />
            თავისუფალი ლოტების ნახვა
          </span>
          <ArrowUpRight className="size-4 shrink-0 text-white/40 transition-transform duration-300 group-hover:translate-x-0.5" />
        </a>
      </div>
    </article>
  );
}
