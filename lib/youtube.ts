/**
 * A project's video, as a YouTube video id.
 *
 * YouTube rather than an upload (2026-09-29): the first developer delivery
 * held a 1.2GB film, and Cloudinary's free plan, Vercel's function limits
 * and a visitor's phone data plan all say no to serving that ourselves.
 * YouTube already transcodes, streams at the viewer's bandwidth and costs
 * nothing.
 *
 * Only the 11-character id is stored, never the URL a broker pasted: the
 * same video arrives as a watch link, a youtu.be share link, a Shorts link
 * or an embed link, and storing whichever came first would make the page
 * parse four URL shapes on every render. One id, one embed.
 */

const ID = /^[A-Za-z0-9_-]{11}$/;

/** The video id in anything a broker is likely to paste, or `""`. */
export function youtubeIdOf(input: string): string {
  const text = input.trim();
  if (ID.test(text)) return text;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return "";
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let candidate = "";
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? "";
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [first, second] = url.pathname.split("/").filter(Boolean);
    if (first === "watch") candidate = url.searchParams.get("v") ?? "";
    else if (["embed", "shorts", "live", "v"].includes(first ?? "")) candidate = second ?? "";
  }
  return ID.test(candidate) ? candidate : "";
}

/** What the page's player loads once the visitor presses play. */
export function youtubeEmbedUrl(id: string) {
  // The no-cookie host sets nothing until the video is played, and
  // `rel=0` keeps the end screen on this channel rather than a competitor's.
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}

/** YouTube's own still, shown until then. */
export function youtubeThumbnailUrl(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
