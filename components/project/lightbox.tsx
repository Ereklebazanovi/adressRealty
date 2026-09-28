"use client";

import { useCallback, useEffect } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";

/** One frame in the viewer: a source and the alt text that goes with it. */
export type LightboxImage = { src: string; alt: string };

/**
 * Full-screen image viewer, shared by the gallery and the floor plans.
 *
 * It started inside the gallery. The floor plans then needed the same thing
 * for a different reason — an architectural drawing at card size is unreadable
 * and the whole point of uploading a real one is that it can be examined — and
 * a second copy of the keyboard handling, the scroll lock and the arrows was
 * not worth writing. What is genuinely different between the two callers is
 * the grid in front of it, and that stays in each.
 *
 * `index` is owned by the caller so the viewer opens on the thing that was
 * clicked; `null` means closed, and `onIndex` is how it closes itself.
 */
export function Lightbox({
  images,
  index,
  onIndex,
  label,
}: {
  images: LightboxImage[];
  index: number | null;
  onIndex: (index: number | null) => void;
  /** Names the dialog for a screen reader, e.g. "Gallery" or "Layouts". */
  label: string;
}) {
  const { t } = useLocale();

  const close = useCallback(() => onIndex(null), [onIndex]);
  const step = useCallback(
    (delta: number) => {
      if (index === null) return;
      onIndex((index + delta + images.length) % images.length);
    },
    [index, images.length, onIndex],
  );

  // Keyboard control and scroll lock while the viewer is open.
  useEffect(() => {
    if (index === null) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, close, step]);

  return (
    <AnimatePresence>
      {index !== null && images[index] && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="fixed inset-0 z-70 flex flex-col bg-petrol-900/97 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between px-5 py-4 sm:px-8">
            <span className="text-[0.8rem] tabular-nums text-cream/60">
              {index + 1} / {images.length}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label={t(dict.detail.close)}
              className="inline-flex size-10 items-center justify-center rounded-xl border border-cream/20 text-cream/80 transition-colors hover:border-cream/45 hover:text-cream"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-16">
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-full w-full"
            >
              <Image
                src={images[index].src}
                unoptimized={images[index].src.startsWith("/api/vip-media/")}
                alt={images[index].alt}
                fill
                sizes="100vw"
                // `contain`, not `cover`: a floor plan cropped to fill the
                // frame is a floor plan with its corner rooms missing.
                className="object-contain"
              />
            </motion.div>

            {images.length > 1 && (
              <>
                <Arrow
                  side="left"
                  label={t(dict.detail.prev)}
                  onClick={() => step(-1)}
                />
                <Arrow
                  side="right"
                  label={t(dict.detail.next)}
                  onClick={() => step(1)}
                />
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Arrow({
  side,
  label,
  onClick,
}: {
  side: "left" | "right";
  label: string;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "absolute top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-cream/20 bg-petrol-900/70 text-cream/80 backdrop-blur-md transition-colors hover:border-cream/45 hover:text-cream",
        side === "left" ? "left-2 sm:left-5" : "right-2 sm:right-5",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
