import type { ReactNode } from "react";

/** The public card and the office preview share typography and hierarchy.
 * Links, lead capture and media delivery remain with their respective owners,
 * so inspecting a private proposal cannot create a public enquiry or URL. */
export function ProjectCardHeading({ developer, name, location, district, highlight, title, compact = false }: {
  developer: string; name: string; location: string; district: string; highlight: string; title?: ReactNode; compact?: boolean;
}) {
  return <>
    {developer && <p className="eyebrow text-petrol/70">{developer}</p>}
    <h3 className="mt-2.5 font-display text-[1.45rem] leading-[1.18] font-normal text-petrol lg:text-[1.55rem]">{title ?? name}</h3>
    {(location || district) && <p className="mt-1.5 text-[0.8rem] text-petrol/70">{[location, district].filter(Boolean).join(" · ")}</p>}
    {highlight && <p className={`mt-3.5 text-[0.82rem] leading-relaxed text-petrol/80 ${compact ? "line-clamp-3" : ""}`}>{highlight}</p>}
  </>;
}

export function ProjectCardPrice({ children, supplement }: { children: ReactNode; supplement?: ReactNode }) {
  return <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
    <span className="font-display text-[1.75rem] leading-none text-petrol tabular-nums lg:text-[1.85rem]">{children}</span>
    {supplement && <span className="text-[0.9rem] leading-none text-petrol/70 tabular-nums">{supplement}</span>}
  </div>;
}
