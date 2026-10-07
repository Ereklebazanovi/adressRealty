import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import type { UploadTicket } from "../cloudinary";
import type { PictureCut } from "../assistant-cuts";
import type { ImageBlockParam } from "@anthropic-ai/sdk/resources/messages";

/** Deterministic, owner-scoped originals are registered before uploading.
 * A lost response therefore cannot leave an untracked public asset. Upload
 * response signatures authenticate public_id/version; URLs are built here,
 * never accepted from the model, and have no transformation escape hatch. */
export type CutUpload = { public_id: string; version: number; signature: string };
export interface CutAssets {
  ticket(cut: PictureCut): UploadTicket;
  verify(cut: PictureCut, response: unknown): string;
  find(cut: PictureCut): Promise<string | null>;
  delete(cut: PictureCut): Promise<void>;
  reviewImage(cut: PictureCut, signal: AbortSignal): Promise<ImageBlockParam>;
}
export function cutAssets(): CutAssets {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, apiKey = process.env.CLOUDINARY_API_KEY, secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) throw new Error("სურათების დამატება ჯერ მზად არ არის.");
  const sign = (params: Record<string, unknown>) => createHash("sha1").update(Object.keys(params).sort().map(k => `${k}=${params[k]}`).join("&") + secret).digest("hex");
  const url = (cut: PictureCut, version: number) => `https://res.cloudinary.com/${cloudName}/image/${cut.deliveryType}/v${version}/${cut.publicId}.jpg`;
  const options = (cut: PictureCut) => ({ cloud_name: cloudName, api_key: apiKey, api_secret: secret, type: cut.deliveryType, resource_type: "image" as const, timeout: 10_000 });
  return {
    reviewImage: async (cut, signal) => {
      // The manifest's signed upload receipt fixes public_id, version and
      // delivery type. Never fetch a browser URL, follow a redirect, or return
      // a VIP delivery signature to the browser/history/spending records.
      const match = cut.url.match(/\/v([1-9][0-9]*)\//), version = Number(match?.[1]);
      if (!Number.isSafeInteger(version) || cut.url !== url(cut, version)) throw new Error("სურათის დედანი ვერ დადასტურდა.");
      const derivative = cloudinary.url(cut.publicId, { ...options(cut), secure: true, sign_url: true, version, format: "jpg", transformation: [{ crop: "limit", width: 768, height: 768 }] });
      const response = await fetch(derivative, { signal, cache: "no-store", redirect: "error" });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) throw new Error("სურათის შემოწმებისთვის მიღება ვერ მოხერხდა.");
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 3_000_000) throw new Error("შესამოწმებელი სურათი მეტისმეტად დიდია.");
      return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: bytes.toString("base64") } };
    },
    ticket: cut => {
      const timestamp = Math.floor(Date.now() / 1000), params = { public_id: cut.publicId, timestamp, type: cut.deliveryType, overwrite: false, format: "jpg" };
      return { cloudName, apiKey, timestamp, signature: sign(params), folder: "", deliveryType: cut.deliveryType, publicId: cut.publicId, overwrite: false, format: "jpg" };
    },
    verify: (cut, value) => {
      const p = value as CutUpload;
      if (!p || typeof p !== "object" || Object.keys(p).sort().join() !== "public_id,signature,version" || p.public_id !== cut.publicId || !Number.isSafeInteger(p.version) || p.version < 1 || !/^[a-f0-9]{40}$/.test(p.signature)) throw new Error("ატვირთული სურათი ვერ დადასტურდა.");
      const expected = sign({ public_id: p.public_id, version: p.version });
      if (!timingSafeEqual(Buffer.from(expected), Buffer.from(p.signature))) throw new Error("ატვირთული სურათი ვერ დადასტურდა.");
      return url(cut, p.version);
    },
    find: async cut => {
      try {
        const asset = await cloudinary.api.resource(cut.publicId, options(cut));
        if (asset.public_id !== cut.publicId || asset.type !== cut.deliveryType || asset.resource_type !== "image" || asset.format !== "jpg" || !Number.isSafeInteger(asset.version) || asset.version < 1) throw new Error("ატვირთული სურათი ვერ დადასტურდა.");
        return url(cut, asset.version);
      } catch (error) { if ((error as { error?: { http_code?: number }; http_code?: number }).error?.http_code === 404 || (error as { http_code?: number }).http_code === 404) return null; throw error; }
    },
    delete: async cut => {
      const result = await cloudinary.uploader.destroy(cut.publicId, { ...options(cut), invalidate: true });
      if (!["ok", "not found"].includes(result.result)) throw new Error("სურათი ვერ წაიშალა.");
    },
  };
}
