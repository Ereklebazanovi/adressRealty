/**
 * Shrinking an oversized photograph in the browser, before it is uploaded.
 *
 * Developers send renders straight out of the visualiser: 15MB PNGs at
 * 5000px were the norm in the first real delivery (2026-09-29). Cloudinary's
 * free plan refuses anything over 10MB, and the panel used to pass that
 * refusal on as "the file is too big" - which left the broker to find an
 * image tool, the one step a panel handed to non-technical people must not
 * need. So the panel does it: a file over the limit is decoded, scaled and
 * re-encoded here, and only the result is uploaded.
 *
 * Only files over the limit are touched. A file that fits is uploaded as
 * the photographer delivered it, because Cloudinary resizes on delivery
 * anyway and re-encoding a good JPEG only loses quality.
 *
 * WebP first, because it keeps transparency (a partner logo, a floor plan
 * on a transparent ground) and is smaller at the same quality. A browser
 * that cannot encode WebP gets a JPEG on a white ground - white rather than
 * the canvas's default black, or a transparent floor plan turns into a
 * black rectangle.
 */

/** Cloudinary's free-plan ceiling. Anything above is shrunk, not refused. */
export const UPLOAD_LIMIT_BYTES = 10 * 1024 * 1024;

/**
 * Aim below the limit rather than at it: the multipart body adds a little,
 * and landing at 9.99MB leaves no margin for a browser that encodes a touch
 * larger than it reported.
 */
export const SHRINK_TARGET_BYTES = 9 * 1024 * 1024;

/**
 * What a browser can still reasonably decode. A 200MB TIFF-sized PNG would
 * take the tab down on a phone; refused with a clear message instead.
 */
export const MAX_SOURCE_BYTES = 80 * 1024 * 1024;

/** Wider than any screen the site renders on, including a 4K laptop. */
export const MAX_EDGE = 3200;

/**
 * The attempts, gentlest first. Each is tried only if the one before still
 * came out over the target: quality drops before resolution does, since a
 * render loses detail visibly when downscaled and hardly at all at q0.8.
 */
export const SHRINK_STEPS: readonly { edge: number; quality: number }[] = [
  { edge: MAX_EDGE, quality: 0.86 },
  { edge: MAX_EDGE, quality: 0.78 },
  { edge: 2560, quality: 0.8 },
  { edge: 2048, quality: 0.76 },
  { edge: 1600, quality: 0.72 },
];

export function needsShrink(bytes: number) {
  return bytes > UPLOAD_LIMIT_BYTES;
}

/** Scale `width` x `height` to fit `edge` on its longer side; never enlarge. */
export function fitWithin(width: number, height: number, edge: number) {
  const longest = Math.max(width, height);
  if (longest <= edge) return { width, height };
  const scale = edge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** `render.final.png` -> `render.final.webp`; a name without one gains it. */
export function renamed(name: string, extension: string) {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return `${stem}.${extension}`;
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * The file to upload: `file` itself when it fits, a smaller copy when not.
 * Throws when the browser cannot decode it or no step gets it under the
 * target; the caller turns that into a message.
 */
export async function shrinkForUpload(file: File): Promise<File> {
  if (!needsShrink(file.size)) return file;

  // `from-image` applies the EXIF rotation, so a phone photo stays upright.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    for (const step of SHRINK_STEPS) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, step.edge);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas");
      context.imageSmoothingQuality = "high";

      let blob = await encodeWebp(canvas, context, bitmap, width, height, step.quality);
      let extension = "webp";
      if (!blob) {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(bitmap, 0, 0, width, height);
        blob = await encode(canvas, "image/jpeg", step.quality);
        extension = "jpg";
      }
      if (blob && blob.size <= SHRINK_TARGET_BYTES) {
        return new File([blob], renamed(file.name, extension), {
          type: blob.type,
          lastModified: file.lastModified,
        });
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error("still too large");
}

/** A WebP blob, or `null` when this browser silently encodes something else. */
async function encodeWebp(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number,
) {
  context.clearRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await encode(canvas, "image/webp", quality);
  // Older Safari ignores the requested type and hands back a PNG.
  return blob?.type === "image/webp" ? blob : null;
}
