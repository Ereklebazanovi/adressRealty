"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

/**
 * The supplied artwork is an icon-only mark with no wordmark, so the company
 * name is set in type beside it.
 *
 * logo1.png is the transparent cut. The cream disc in logo2.png was drawn at
 * #f7f4ef — the same value as the page ground — so on ivory the disc would be
 * invisible anyway; using the transparent file just avoids a hard edge where
 * the two whites fail to match after image compression.
 */
export function Logo({
  className,
  markSize = 38,
  onClick,
}: {
  className?: string;
  markSize?: number;
  onClick?: () => void;
}) {
  const { t, locale } = useLocale();

  return (
    <Link
      href={`/${locale}`}
      onClick={onClick}
      aria-label={`ADRESS REALTY - ${t(dict.header.home)}`}
      className={cn("group flex items-center gap-3", className)}
    >
      <Image
        src="/logo1.png"
        alt=""
        width={markSize}
        height={markSize}
        preload
        className="shrink-0 transition-transform duration-500 group-hover:scale-105"
        style={{ width: markSize, height: markSize }}
      />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[0.95rem] font-medium tracking-[0.2em] text-petrol sm:text-base">
          ADRESS
        </span>
        <span className="mt-1 text-[0.6rem] font-medium tracking-[0.42em] text-brand-600">
          REALTY
        </span>
      </span>
    </Link>
  );
}
