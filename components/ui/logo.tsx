import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { site } from "@/lib/site";

/**
 * The supplied artwork is an icon-only mark with no wordmark, so the company
 * name is set in type beside it.
 */
export function Logo({
  className,
  markSize = 38,
}: {
  className?: string;
  markSize?: number;
}) {
  return (
    <Link
      href="/"
      aria-label={`${site.name} — მთავარი გვერდი`}
      className={cn("group flex items-center gap-3", className)}
    >
      <Image
        src="/logo2.png"
        alt=""
        width={markSize}
        height={markSize}
        preload
        className="shrink-0 rounded-full transition-transform duration-500 group-hover:scale-105"
        style={{ width: markSize, height: markSize }}
      />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[0.95rem] font-medium tracking-[0.2em] text-white/95 sm:text-base">
          ADDRESS
        </span>
        <span className="mt-1 text-[0.6rem] font-medium tracking-[0.42em] text-brand-300/80">
          REALTY
        </span>
      </span>
    </Link>
  );
}
