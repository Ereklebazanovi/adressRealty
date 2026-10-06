import { MAX_SOURCE_BYTES } from "./image-shrink";

/**
 * Cloudinary — where the project photographs live.
 *
 * Developers hand the agency files, not links, so the panel takes files. The
 * browser uploads straight to Cloudinary; nothing large passes through this
 * app's server. What the server does is sign the request, which is what keeps
 * the upload endpoint closed to everyone but a signed-in broker — see
 * `app/api/cloudinary/sign/route.ts`.
 *
 * The cloud name is public by design: it is part of every delivery URL. The
 * API key and secret are server-only and must never be `NEXT_PUBLIC_`.
 */

/** Public — it is in the URL of every image the site serves. */
export const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

export const isCloudinaryConfigured = CLOUD_NAME.length > 0;

/** Everything uploaded from the panel lands here, so the account stays tidy. */
export const UPLOAD_FOLDER = "address-realty/projects";

/** The delivery host, for `next.config.ts` and for recognising a URL. */
export const CLOUDINARY_HOST = "res.cloudinary.com";

/* ------------------------------ constraints ------------------------------ */

/**
 * What the picker accepts.
 *
 * Generous on size because the point is that the broker uploads the original
 * the photographer sent — Cloudinary is what turns a 9MB master into a 200KB
 * AVIF on delivery. Its free plan refuses a file over 10MB; the panel used to
 * refuse those too, and since 2026-09-29 shrinks them in the browser instead
 * (`lib/image-shrink.ts`). What is still refused is a file too large for a
 * browser to decode.
 */
export const MAX_UPLOAD_BYTES = MAX_SOURCE_BYTES;

export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

/** For the file input's `accept`, which also filters the OS picker. */
export const ACCEPT_ATTRIBUTE = ACCEPTED_TYPES.join(",");

export function describeUploadProblem(file: File): string | null {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "მხოლოდ JPG, PNG, WebP ან AVIF.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = Math.round(file.size / (1024 * 1024));
    return `ფაილი ${mb}MB-ია. მაქსიმუმი ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB.`;
  }
  return null;
}

/* ------------------------------ url helpers ------------------------------ */

export function isCloudinaryUrl(url: string) {
  return url.includes(`${CLOUDINARY_HOST}/`);
}

/**
 * A small, cheap version of an image, for the editor's own previews.
 *
 * Cloudinary transformations are inserted into the path rather than passed as
 * a query string, so this is a string splice at `/upload/`. `f_auto,q_auto`
 * lets Cloudinary pick the format and quality; `c_fill` crops to the box.
 *
 * Only applied to Cloudinary URLs. The six imported projects still point at
 * Unsplash, and those pass through untouched — the panel has to be able to
 * show what is already there, not only what it uploaded.
 */
export function thumbnailUrl(url: string, size = 160) {
  if (!isCloudinaryUrl(url)) return url;
  return url.replace(
    "/upload/",
    `/upload/c_fill,g_auto,w_${size},h_${size},f_auto,q_auto/`,
  );
}

/** "Cloudinary" / "Unsplash" / the bare host — shown under a preview. */
export function imageHostLabel(url: string) {
  if (!url) return "";
  if (isCloudinaryUrl(url)) return "Cloudinary";
  try {
    const host = new URL(url).hostname;
    return host === "images.unsplash.com" ? "Unsplash" : host;
  } catch {
    return "";
  }
}

/* ------------------------------ upload types ----------------------------- */

/** What `/api/cloudinary/sign` hands back to the browser. */
export type UploadTicket = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  deliveryType: "upload" | "authenticated";
  /** Chosen PDF cuts use deterministic originals, so lost uploads can be removed. */
  publicId?: string;
  overwrite?: false;
  format?: "jpg";
};

/** The fields of Cloudinary's upload response this app actually uses. */
export type UploadedImage = {
  url: string;
  width: number;
  height: number;
  /** The name the file had on the broker's machine - it often carries the area. */
  fileName?: string;
  receipt?: { public_id: string; version: number; signature: string };
};

export function uploadEndpoint(cloudName: string) {
  return `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
}

/** The default upload type is public; VIP must opt into authenticated bytes. */
export function vipPhotosAreProtected(project: {
  image: string;
  gallery: readonly { src: string }[];
  plans: readonly { planImage: string }[];
  layoutImages?: readonly { image: string }[];
}): boolean {
  const images = [project.image, ...project.gallery.map((entry) => entry.src), ...project.plans.map((plan) => plan.planImage), ...(project.layoutImages ?? []).map((entry) => entry.image)]
    .filter(Boolean);
  return images.every((url) => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/authenticated\//.test(url));
}

export function publicPhotosAreOpen(project: {
  image: string;
  gallery: readonly { src: string }[];
  plans: readonly { planImage: string }[];
  layoutImages?: readonly { image: string }[];
}): boolean {
  const images = [project.image, ...project.gallery.map((entry) => entry.src), ...project.plans.map((plan) => plan.planImage), ...(project.layoutImages ?? []).map((entry) => entry.image)]
    .filter(Boolean);
  return images.every((url) => !url.includes("/image/authenticated/"));
}
