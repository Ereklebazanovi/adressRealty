import "server-only";

import { v2 as cloudinary } from "cloudinary";
import type { Project } from "./data";

export type VipLinkKind = "vip" | "s";

/** The browser sees a checked same-origin route, never the source asset URL. */
export function vipMediaPath(kind: VipLinkKind, token: string, slug: string, slot: string) {
  return `/api/vip-media/${kind}/${encodeURIComponent(token)}/${encodeURIComponent(slug)}/${encodeURIComponent(slot)}`;
}

export function protectVipProject(project: Project, kind: VipLinkKind, token: string): Project {
  if (project.visibility !== "vip") return project;
  const path = (slot: string) => vipMediaPath(kind, token, project.slug, slot);
  return {
    ...project,
    image: path("cover"),
    gallery: project.gallery.map((entry, index) => ({ ...entry, src: path(`gallery-${index}`) })),
    plans: project.plans.map((plan, index) => ({
      ...plan,
      planImage: plan.planImage ? path(`plan-${index}`) : "",
    })),
    ...(project.layoutImages
      ? { layoutImages: project.layoutImages.map((entry, index) => ({ ...entry, image: path(`layout-${index}`) })) }
      : {}),
  };
}

/** Resolve a slot only from the privileged project, not from a client URL. */
export function vipSourceOf(project: Project, slot: string): string | null {
  if (slot === "cover") return project.image;
  const gallery = /^gallery-(\d{1,3})$/.exec(slot);
  if (gallery) return project.gallery[Number(gallery[1])]?.src ?? null;
  const plan = /^plan-(\d{1,2})$/.exec(slot);
  if (plan) return project.plans[Number(plan[1])]?.planImage ?? null;
  const layout = /^layout-(\d{1,3})$/.exec(slot);
  if (layout) return project.layoutImages?.[Number(layout[1])]?.image ?? null;
  return null;
}

/**
 * Cloudinary's authenticated type protects originals and derivations. The
 * unsigned source URL identifies the asset but cannot deliver it. Its signed
 * URL is created only here, used server-to-server, and never serialized into
 * a page, redirect, or log.
 */
export function signedVipSource(source: string): string | null {
  let url: URL;
  try { url = new URL(source); } catch { return null; }
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.search || url.hash) return null;

  const prefix = `/${cloudName}/image/authenticated/`;
  if (!url.pathname.startsWith(prefix)) return null;
  const rest = url.pathname.slice(prefix.length);
  const match = /^(?:v(\d+)\/)?(.+)\.([a-zA-Z0-9]{2,5})$/.exec(rest);
  if (!match || match[2].includes("..") || match[2].startsWith("/")) return null;

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return cloudinary.url(match[2], {
    secure: true,
    sign_url: true,
    type: "authenticated",
    version: match[1] ? Number(match[1]) : undefined,
    format: match[3],
    analytics: false,
  });
}

export async function fetchVipSource(source: string): Promise<Response | null> {
  const signed = signedVipSource(source);
  // Legacy demo photographs are already public; they are never accepted by
  // the new VIP uploader. Keep only this known host for the migration period.
  const legacy = /^https:\/\/images\.unsplash\.com\//.test(source) ? source : null;
  if (!signed && !legacy) return null;
  const response = await fetch(signed ?? legacy!, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok ? response : null;
}

