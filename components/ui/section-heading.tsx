import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <Reveal className={cn("max-w-2xl", className)}>
      <div className="flex items-center gap-3.5">
        <span className="h-px w-10 bg-brand-600" />
        <span className="eyebrow text-brand-600">{eyebrow}</span>
      </div>
      <h2 className="mt-6 font-display text-[1.9rem] leading-[1.15] font-medium tracking-[-0.01em] text-petrol text-balance sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
      {description && (
        <p className="mt-5 text-[0.95rem] leading-relaxed text-petrol/75">
          {description}
        </p>
      )}
    </Reveal>
  );
}
