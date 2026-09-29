"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { dict } from "@/lib/dictionary";
import { youtubeEmbedUrl, youtubeThumbnailUrl } from "@/lib/youtube";
import { useLocale } from "@/components/site/locale-context";

/**
 * The project's film, as a still until the visitor asks for it.
 *
 * YouTube's player is close to a megabyte of script and sets its cookies the
 * moment its iframe loads, on a page whose job on a phone is to load the
 * photographs fast. So the page draws YouTube's own thumbnail with a play
 * button, and the iframe exists only after a tap - which is also what makes
 * the no-cookie host mean something.
 */
export function ProjectVideo({ videoId, projectName }: { videoId: string; projectName: string }) {
  const { t } = useLocale();
  const [playing, setPlaying] = useState(false);
  const label = t(dict.detail.videoPlay);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-petrol">
      {playing ? (
        <iframe
          src={youtubeEmbedUrl(videoId)}
          title={`${projectName} - ${t(dict.detail.videoHeading)}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`${label}: ${projectName}`}
          className="group absolute inset-0 size-full cursor-pointer"
        >
          {/* A plain <img>: YouTube's still is already sized for this, and
              next/image would need i.ytimg.com opened in remotePatterns for
              one decorative frame. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={youtubeThumbnailUrl(videoId)}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
          />
          <span className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-ivory/90 text-petrol shadow-lg transition-colors group-hover:bg-ivory sm:size-20">
            <Play className="ml-1 size-7 fill-current sm:size-8" />
          </span>
        </button>
      )}
    </div>
  );
}
