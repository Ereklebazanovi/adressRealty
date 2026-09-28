"use client";

import { useState } from "react";
import Image from "next/image";
import { Expand } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";
import { imageKindLabels, type GalleryImage } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Lightbox } from "./lightbox";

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
    `${projectName} - ${t(imageKindLabels[image.kind])}`;

  const [cover, ...rest] = images;

  /*
   * The caller drops this whole section when the gallery is empty; this is the
   * belt under that brace.
   *
   * Worth having twice because the failure mode is not an empty grid — the
   * alt text is built from `cover.kind`, so an empty array threw during render
   * and took the project page with it.
   */
  if (!cover) return null;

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

      <p className="mt-4 text-[0.75rem] text-petrol/70">
        {t(dict.detail.galleryHint)}
      </p>

      <Lightbox
        images={images.map((image) => ({
          src: image.src,
          alt: altFor(image),
        }))}
        index={openIndex}
        onIndex={setOpenIndex}
        label={t(dict.detail.galleryHeading)}
      />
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
        "group relative overflow-hidden rounded-2xl border border-rule transition-colors duration-500 hover:border-petrol/30",
        className,
      )}
    >
      <Image
        src={image.src}
        unoptimized={image.src.startsWith("/api/vip-media/")}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
      />
      <span className="absolute inset-0 bg-scrim/5 transition-colors duration-500 group-hover:bg-scrim/30" />
      <span className="absolute right-3 bottom-3 inline-flex size-9 items-center justify-center rounded-lg border border-cream/20 bg-scrim/60 text-cream/90 opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
        <Expand className="size-4" />
      </span>
    </button>
  );
}
