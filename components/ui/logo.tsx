"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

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
  const { t, locale } = useLocale();

  return (
    <Link
      href={`/${locale}`}
      aria-label={`${site.name} — ${t(dict.header.home)}`}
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
