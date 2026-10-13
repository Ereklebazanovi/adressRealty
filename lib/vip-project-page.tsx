import "server-only";

import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProjectDetail } from "@/components/project/project-detail";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { readPrivilegedAvailability } from "./firebase/availability-privileged";
import { readPrivilegedProject } from "./firebase/projects-privileged";
import { readSelection } from "./firebase/selections-read";
import { readVipAccess } from "./firebase/vip-access-read";
import { isLocale } from "./i18n";
import { protectVipProject, type VipLinkKind } from "./vip-media";
import { visitorAvailability, visitorProject } from "./project-prices";

/**
 * The link check and the project, once per request: the metadata and the page
 * both ask, and each privileged read is a billed Firestore read.
 */
const authorizedProject = cache(async (kind: VipLinkKind, token: string, slug: string) => {
  if (kind === "vip") {
    const access = await readVipAccess(token);
    if (!access || access.revokedAt) return null;
  } else {
    const selection = await readSelection(token);
    if (!selection || selection.revokedAt || !selection.items.some((item) => item.projectSlug === slug)) return null;
  }
  try {
    const project = await readPrivilegedProject(slug);
    return project?.visibility === "vip" ? visitorProject(project) : null;
  } catch {
    // No server credential, or IAM refused it. A 404, like a link that does
    // not open this project: an error page would be the same dead end with
    // a stack trace in the server log and a "something went wrong" to the
    // client the office just sent a link to.
    console.error("[vip-project] privileged read unavailable");
    return null;
  }
});

/** The board is an extra on the page; a failed read costs the board, not the page. */
async function boardOf(slug: string) {
  try {
    return await readPrivilegedAvailability(slug);
  } catch {
    console.error("[vip-project] availability read failed");
    return null;
  }
}

/** Both personal-link families resolve the same protected project detail. */
export async function vipProjectMetadata(kind: VipLinkKind, locale: string, token: string, slug: string): Promise<Metadata> {
  if (!isLocale(locale)) notFound();
  const project = await authorizedProject(kind, token, slug);
  if (!project) notFound();
  return {
    title: project.name,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
    openGraph: { title: project.name, type: "website" },
  };
}

export async function vipProjectPage(kind: VipLinkKind, locale: string, token: string, slug: string) {
  if (!isLocale(locale)) notFound();
  await connection();
  const project = await authorizedProject(kind, token, slug);
  if (!project) notFound();
  const availability = visitorAvailability(await boardOf(slug), project);
  const backHref = kind === "vip" ? `/${locale}/vip/${token}` : `/${locale}/s/${token}`;
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <ProjectDetail
          project={protectVipProject(project, kind, token)}
          availability={availability}
          backHref={backHref}
        />
      </main>
      <SiteFooter />
    </>
  );
}
