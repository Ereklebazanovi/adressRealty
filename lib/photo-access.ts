import "server-only";
import { v2 as cloudinary } from "cloudinary";

/**
 * Switching a project between public and VIP gives each picture a copy of the
 * other delivery type (the user, 2026-10-19). The editor used to refuse the
 * switch and ask the office to upload every photo, drawing and plan picture
 * again by hand.
 *
 * Cloudinary keys an asset by its type and public id, so upload/X and
 * authenticated/X live side by side. The copy keeps the public id: with
 * overwrite off a second run returns the copy that exists, and switching back
 * finds the original again instead of making a third file. Originals are kept,
 * by the user's decision: nothing on the site links them after the switch, and
 * offers already sent keep their pictures.
 */
export type PhotoAccess = "public" | "vip";
type Stored = { type: "upload" | "authenticated"; version: number | undefined; publicId: string; format: string };
const MAX_PHOTOS = 300;

function config() {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, apiKey = process.env.CLOUDINARY_API_KEY, secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) throw new Error("ფოტოების დაცვა ჯერ მზად არ არის.");
  return { cloud_name: cloudName, api_key: apiKey, api_secret: secret };
}
/** Only this account's stored originals: no transformation, query or other host. */
export function storedImage(source: string, cloudName: string): Stored | null {
  let url: URL;
  try { url = new URL(source); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.username || url.password || url.search || url.hash) return null;
  const match = new RegExp(`^/${cloudName}/image/(upload|authenticated)/(?:v(\\d+)/)?([A-Za-z0-9_./-]+?)\\.([A-Za-z0-9]{2,5})$`).exec(url.pathname);
  if (!match || match[3].includes("//") || match[3].includes("..") || match[3].startsWith("/")) return null;
  return { type: match[1] as Stored["type"], version: match[2] ? Number(match[2]) : undefined, publicId: match[3], format: match[4] };
}
export function photoAccessOf(source: string): PhotoAccess {
  return source.includes("/image/authenticated/") ? "vip" : "public";
}

/** Returns old URL -> URL of the requested access, for every picture given. */
export async function photosWithAccess(sources: unknown, access: unknown): Promise<Record<string, string>> {
  if (access !== "public" && access !== "vip") throw new Error("აირჩიეთ საჯარო ან VIP.");
  if (!Array.isArray(sources) || sources.length > MAX_PHOTOS || sources.some(s => typeof s !== "string")) throw new Error("ფოტოების სია არასწორია.");
  const pending = [...new Set(sources as string[])].filter(source => source && photoAccessOf(source) !== access);
  const out: Record<string, string> = {};
  if (!pending.length) return out;
  const options = config(), type = access === "vip" ? "authenticated" : "upload";
  for (const source of pending) if (!storedImage(source, options.cloud_name)) throw new Error("ერთ-ერთი ფოტო ამ ანგარიშზე ატვირთული არ არის. ის ხელით შეცვალეთ.");
  // Four at a time: a project carries dozens of photos and drawings.
  for (let i = 0; i < pending.length; i += 4) await Promise.all(pending.slice(i, i + 4).map(async source => {
    const stored = storedImage(source, options.cloud_name)!;
    // An authenticated original can only be read through a signed URL, built
    // here and handed to Cloudinary only; it never reaches the browser.
    const from = stored.type === "authenticated"
      ? cloudinary.url(stored.publicId, { ...options, secure: true, sign_url: true, type: "authenticated", version: stored.version, format: stored.format, analytics: false })
      : source;
    try {
      const copy = await cloudinary.uploader.upload(from, { ...options, public_id: stored.publicId, type, overwrite: false, resource_type: "image", timeout: 60_000 });
      if (copy.public_id !== stored.publicId || copy.type !== type || !Number.isSafeInteger(copy.version)) throw new Error("unexpected copy");
      out[source] = `https://res.cloudinary.com/${options.cloud_name}/image/${type}/v${copy.version}/${copy.public_id}.${copy.format}`;
    } catch { throw new Error("ფოტოს ასლი ვერ შეიქმნა. ცოტა ხანში კვლავ სცადეთ; პროექტი არ შეცვლილა."); }
  }));
  return out;
}
