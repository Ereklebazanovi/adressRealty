import type { User } from "firebase/auth";
import type { ProjectDoc } from "@/lib/projects";

/** Every picture a project shows: main photo, gallery, plan pictures, drawings. */
export function picturesOf(project: Pick<ProjectDoc, "image" | "gallery" | "plans" | "layoutImages">) {
  return [project.image, ...project.gallery.map(g => g.src), ...project.plans.map(p => p.planImage), ...project.layoutImages.map(d => d.image)].filter(Boolean);
}
/** Copies in the access a new visibility needs; the caller saves them. */
export async function copyPicturesFor(user: User, visibility: "public" | "vip", images: string[]): Promise<Record<string, string>> {
  const response = await fetch("/api/cloudinary/access", { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, body: JSON.stringify({ visibility, images }) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.photos) throw new Error(typeof body.error === "string" ? body.error : "ფოტოების ასლი ვერ შეიქმნა. კვლავ სცადეთ.");
  return body.photos;
}
