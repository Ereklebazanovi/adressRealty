"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { imageKindLabels, type GalleryImage } from "@/lib/data";
import { cn } from "@/lib/utils";

export function Gallery({
  images,
  projectName,
}: {
  images: GalleryImage[];
  projectName: string;
}) {
  const { t } = useLocale();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const altFor = (image: GalleryImage) =>
    `${projectName} — ${t(imageKindLabels[image.kind])}`;

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) =>
      setOpenIndex((i) =>
        i === null ? i : (i + delta + images.length) % images.length,
      ),
    [images.length],
  );

  // Keyboard control and scroll lock while the lightbox is open.
  useEffect(() => {
    if (openIndex === null) return;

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
  }, [openIndex, close, step]);

  const [cover, ...rest] = images;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <GalleryTile
          image={cover}
          alt={altFor(cover)}
          onOpen={() => setOpenIndex(0)}
          className="col-span-2 aspect-16/9 lg:col-span-4"
          sizes="(min-width: 1024px) 1100px, 100vw"
          preload
        />

        {rest.map((image, i) => (
          <GalleryTile
            key={`${image.src}-${i}`}
            image={image}
            alt={altFor(image)}
            onOpen={() => setOpenIndex(i + 1)}
            className="aspect-4/3"
            sizes="(min-width: 1024px) 280px, 50vw"
          />
        ))}
      </div>

      <p className="mt-4 text-[0.75rem] text-white/30">
        {t(dict.detail.galleryHint)}
      </p>

      <AnimatePresence>
        {openIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-modal="true"
            aria-label={t(dict.detail.galleryHeading)}
            className="fixed inset-0 z-70 flex flex-col bg-ink-950/97 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between px-5 py-4 sm:px-8">
              <span className="text-[0.8rem] tabular-nums text-white/50">
                {openIndex + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={close}
                aria-label={t(dict.detail.close)}
                className="inline-flex size-10 items-center justify-center rounded-xl border border-white/10 text-white/80 transition-colors hover:border-white/25 hover:text-white"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-16">
              <motion.div
                key={openIndex}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="relative h-full w-full"
              >
                <Image
                  src={images[openIndex].src}
                  alt={altFor(images[openIndex])}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
              </motion.div>

              {images.length > 1 && (
                <>
                  <LightboxArrow
                    side="left"
                    label={t(dict.detail.prev)}
                    onClick={() => step(-1)}
                  />
                  <LightboxArrow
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
    </>
  );
}

function GalleryTile({
  image,
  alt,
  onOpen,
  className,
  sizes,
  preload,
}: {
  image: GalleryImage;
  alt: string;
  onOpen: () => void;
  className?: string;
  sizes: string;
  preload?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-white/10 transition-colors duration-500 hover:border-white/25",
        className,
      )}
    >
      <Image
        src={image.src}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
      />
      <span className="absolute inset-0 bg-ink-950/10 transition-colors duration-500 group-hover:bg-ink-950/35" />
      <span className="absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-lg border border-white/15 bg-ink-950/55 text-white/85 opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
        <Expand className="size-4" />
      </span>
    </button>
  );
}

function LightboxArrow({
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
        "absolute top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-ink-900/70 text-white/80 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white",
        side === "left" ? "left-2 sm:left-5" : "right-2 sm:right-5",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
