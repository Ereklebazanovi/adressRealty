"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { youtubeIdOf, youtubeThumbnailUrl } from "@/lib/youtube";
import { Field } from "./field";
import { ui } from "./copy";

/**
 * The project's YouTube video, pasted as whatever link the share button gave.
 *
 * The text is kept here while the broker types, and only the id reaches the
 * document: a half-pasted link must not clear a video that was already set,
 * and an unrecognised one is said under the field instead of saved as junk.
 * The thumbnail is the confirmation - a broker recognises their video from
 * its still far faster than from an id.
 */
export function VideoField({
  videoId,
  onChange,
  disabled,
}: {
  videoId: string;
  onChange: (videoId: string) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(videoId ? `https://youtu.be/${videoId}` : "");
  const parsed = youtubeIdOf(text);
  const unrecognised = text.trim() !== "" && !parsed;

  return (
    <div className="grid gap-2 border-t border-rule pt-4">
      <Field
        label={ui.fieldVideo}
        hint={unrecognised ? undefined : ui.fieldVideoHint}
        value={text}
        onChange={(value) => {
          setText(value);
          const id = youtubeIdOf(value);
          // Emptied on purpose clears the video; mid-typing garbage does not.
          if (id || value.trim() === "") onChange(id);
        }}
        invalid={unrecognised}
        placeholder="https://youtu.be/..."
        disabled={disabled}
      />
      {unrecognised && (
        <p className="text-[0.72rem] text-danger">{ui.fieldVideoInvalid}</p>
      )}
      {videoId && (
        <span className="relative block aspect-video w-40 overflow-hidden rounded border border-rule bg-surface-2">
          {/* A plain <img>: YouTube's still host is not in next/image's
              remotePatterns, and a 160px preview needs no optimising. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={youtubeThumbnailUrl(videoId)} alt="" className="size-full object-cover" />
          <Play className="absolute inset-0 m-auto size-6 text-white drop-shadow" />
        </span>
      )}
    </div>
  );
}
