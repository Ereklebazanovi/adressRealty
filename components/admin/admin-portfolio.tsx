"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/data";
import { readAdminPortfolio } from "@/lib/firebase/projects-admin";
import { OfferForm } from "./offer-form";
import { BrokersAdmin } from "./brokers-admin";
import { SelectionsList } from "./selections-list";
import { SelectionBuilder } from "./selection-builder";
import { ClientPage } from "./client-page";
import { useAuth } from "./auth-provider";
import { ui } from "./copy";

/**
 * These screens used to serialize the whole portfolio into their public RSC
 * payload before the client-side auth gate ran. Read with the signed-in
 * broker's Firestore session instead; security rules deny the query before a
 * non-broker can see even a project name.
 */
function usePortfolio() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  /*
   * Each answer is stamped with the session that asked for it, and one from
   * another session reads as nothing. That is how a sign-out clears the
   * screen without a reset inside the effect: after signing out, or in as
   * someone else, the stored portfolio simply no longer matches.
   */
  const [result, setResult] = useState<{
    uid: string;
    projects: Project[] | null;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    readAdminPortfolio()
      .then((projects) => {
        if (active) setResult({ uid, projects, failed: false });
      })
      .catch(() => {
        if (active) setResult({ uid, projects: null, failed: true });
      });
    return () => { active = false; };
  }, [uid]);

  return result && result.uid === uid
    ? { projects: result.projects, failed: result.failed }
    : { projects: null, failed: false };
}

function PortfolioState({ failed }: { failed: boolean }) {
  return (
    <p role={failed ? "alert" : "status"} className="rounded-md border border-rule bg-surface p-4 text-sm text-petrol/80">
      {failed ? ui.projectLoadError : ui.loading}
    </p>
  );
}

/**
 * Public projects only. An offer links to `/projects/{slug}` and puts the
 * cover in the email, and since VIP closed neither reaches a VIP project: the
 * page 404s and the photograph is authenticated. `/api/offers` refuses one
 * too, but only after the broker has written the note. A VIP apartment goes
 * out as a selection, whose link is the key.
 */
export function AdminOfferPortfolio({ phone }: { phone: string | null }) {
  const { projects, failed } = usePortfolio();
  return projects
    ? <OfferForm projects={projects.filter((project) => project.visibility !== "vip")} phone={phone} />
    : <PortfolioState failed={failed} />;
}

/** Every project, VIP included: the client page sends a VIP project by the member's own link. */
export function AdminClientPortfolio({ id }: { id: string }) {
  const { projects, failed } = usePortfolio();
  return projects ? <ClientPage id={id} projects={projects} /> : <PortfolioState failed={failed} />;
}

export function AdminBrokersPortfolio() {
  const { projects, failed } = usePortfolio();
  return projects
    ? <BrokersAdmin projects={projects.map(({ slug, name }) => ({ slug, name }))} />
    : <PortfolioState failed={failed} />;
}

export function AdminSelectionsPortfolio({ contactId }: { contactId: string | null }) {
  const { projects, failed } = usePortfolio();
  return projects
    ? <SelectionsList projects={projects} contactId={contactId} />
    : <PortfolioState failed={failed} />;
}

export function AdminSelectionBuilderPortfolio({
  initialContactId,
  fromId,
  editId = null,
}: {
  initialContactId: string | null;
  fromId: string | null;
  editId?: string | null;
}) {
  const { projects, failed } = usePortfolio();
  return projects
    ? <SelectionBuilder key={editId ?? "new"} projects={projects} initialContactId={initialContactId} fromId={fromId} editId={editId} />
    : <PortfolioState failed={failed} />;
}
