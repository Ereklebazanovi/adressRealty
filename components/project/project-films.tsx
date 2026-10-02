"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import type { ProjectFilm } from "@/lib/data";
import { dict } from "@/lib/dictionary";
import { useLocale } from "@/components/site/locale-context";

/* A real click attaches the source and calls play in the same gesture. This
 * preserves sound permission on iOS, unlike an autoplay after a React render.
 * Native controls and the poster remain usable when playback is refused. */
function Film({ film }: { film: ProjectFilm }) {
  const { t } = useLocale();
  const ref = useRef<HTMLVideoElement>(null);
  const [opened, setOpened] = useState(false);
  const title = t(film.title);
  const play = () => {
    const video = ref.current;
    if (!video) return;
    video.poster = film.poster;
    video.src = window.matchMedia("(max-width: 767px)").matches ? film.srcSmall : film.src;
    video.controls = true;
    video.muted = false;
    setOpened(true);
    video.play().catch(() => { /* Native controls let the visitor retry. */ });
  };
  return <figure className="min-w-0">
    <div className="relative aspect-video overflow-hidden rounded-2xl border border-rule bg-surface-2">
      <video ref={ref} data-project-film playsInline preload="none" aria-label={title}
        className="absolute inset-0 size-full object-contain" />
      {!opened && <button type="button" onClick={play} aria-label={`${t(dict.detail.filmPlay)}: ${title}`}
        className="group absolute inset-0 size-full cursor-pointer">
        <Image src={film.poster} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        <span className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-ivory/95 text-petrol shadow-lg transition-transform group-hover:scale-110 motion-reduce:transition-none">
          <Play className="ml-1 size-7 fill-current" />
        </span>
      </button>}
    </div>
    <figcaption className="mt-4 flex items-baseline justify-between gap-4 text-petrol">
      <span className="font-display text-xl">{title}</span>
      {film.durationSec > 0 && <span className="text-sm text-petrol/70 tabular-nums">{Math.floor(film.durationSec / 60)}:{String(film.durationSec % 60).padStart(2, "0")}</span>}
    </figcaption>
  </figure>;
}

export function ProjectFilms({ films }: { films: ProjectFilm[] }) {
  return <div className="mt-8 grid gap-8 lg:grid-cols-2">{films.map((film) => <Film key={film.src} film={film} />)}</div>;
}
