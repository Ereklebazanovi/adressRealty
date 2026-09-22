"use client";

import { useMemo, useState } from "react";
import { Check, Mail, Send } from "lucide-react";
import type { Project } from "@/lib/data";
import { locales, localeMeta, pick, sourceLocale, type Locale } from "@/lib/i18n";
import { composeOffer } from "@/lib/offer-email";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Field, FieldHint, FieldLabel } from "./field";
import { SelectField, type Choice } from "./controls";
import { Button, Callout, EmptyState, SectionCard } from "./ui";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * The direct-offer screen.
 *
 * The preview is not a mock-up of the email. It is the email: this component
 * and `/api/offers` call the same `composeOffer`, so what the broker reads on
 * the right of the screen is the document that leaves the building. That is
 * the reason the composer is a pure function in `lib/` rather than something
 * the route builds privately.
 *
 * What is *not* sent from here is the message itself. The request carries a
 * slug, a language, an apartment index and the broker's note; the server
 * reads the project and composes it again. A panel that posted finished HTML
 * would be a way to send anything at all from a verified domain, and one
 * borrowed session would be enough — see the note on the route.
 */

/** No apartment chosen: the offer is about the building. */
const WHOLE_PROJECT = "-1";

type Phase =
  | { at: "idle" }
  | { at: "sending" }
  | { at: "sent"; to: string }
  | { at: "error"; message: string };

export function OfferForm({
  projects,
  /** The office line, read server-side so the preview and the send agree. */
  phone,
}: {
  projects: Project[];
  phone: string | null;
}) {
  const { user } = useAuth();

  const [to, setTo] = useState("");
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const [locale, setLocale] = useState<Locale>("ru");
  const [planValue, setPlanValue] = useState(WHOLE_PROJECT);
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>({ at: "idle" });

  const project = useMemo(
    () => projects.find((row) => row.slug === slug) ?? null,
    [projects, slug],
  );

  /*
   * Reset to the whole building whenever the project changes.
   *
   * The index is positional, so keeping it across a change would silently
   * point at a different apartment in a different building — and the broker
   * would have no way to notice except by reading the preview closely.
   */
  const onProjectChange = (next: string) => {
    setSlug(next);
    setPlanValue(WHOLE_PROJECT);
  };

  const planIndex = Number(planValue);
  const plan =
    project && planIndex >= 0 ? (project.plans[planIndex] ?? null) : null;

  const brokerName = user?.displayName?.trim() || null;

  const composed = useMemo(
    () =>
      project
        ? composeOffer({ project, locale, plan, note, brokerName, phone })
        : null,
    [project, locale, plan, note, brokerName, phone],
  );

  const projectChoices: Choice[] = projects.map((row) => ({
    value: row.slug,
    label: `${row.name} · ${pick(row.location, sourceLocale)}`,
  }));

  const localeChoices: Choice[] = locales.map((code) => ({
    value: code,
    label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
  }));

  const planChoices: Choice[] = [
    { value: WHOLE_PROJECT, label: ui.offerPlanAny },
    ...(project?.plans ?? []).map((row, index) => ({
      value: String(index),
      label: `${pick(row.name, sourceLocale)} · ${row.areaSqm} m² · $${formatAmount(row.priceFromUsd)}`,
    })),
  ];

  const emailLooksRight = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to.trim());
  const busy = phase.at === "sending";
  const canSend = Boolean(project) && emailLooksRight && !busy;

  async function send() {
    if (!user || !project) return;
    setPhase({ at: "sending" });

    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/offers", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          to: to.trim(),
          projectSlug: project.slug,
          locale,
          planIndex,
          note,
        }),
      });

      if (response.ok) {
        setPhase({ at: "sent", to: to.trim() });
        return;
      }

      setPhase({
        at: "error",
        message:
          response.status === 401 || response.status === 403
            ? ui.offerNoAccess
            : ui.offerFailed,
      });
    } catch {
      setPhase({ at: "error", message: ui.offerFailed });
    }
  }

  /** Back to an empty form, keeping the project and language chosen. */
  function reset() {
    setTo("");
    setNote("");
    setPlanValue(WHOLE_PROJECT);
    setPhase({ at: "idle" });
  }

  if (projects.length === 0) {
    return <EmptyState text={ui.offerNoProjects} />;
  }

  if (phase.at === "sent") {
    return (
      <SectionCard title={ui.offerSent} icon={<Check className="size-4" />}>
        <p className="text-[0.85rem] text-petrol/75">
          {ui.offerSentBody}{" "}
          <span className="font-medium text-petrol">{phase.to}</span>
        </p>
        <div className="mt-4">
          <Button onClick={reset}>{ui.offerAnother}</Button>
        </div>
      </SectionCard>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <SectionCard title={ui.offers} icon={<Mail className="size-4" />}>
          <div className="flex flex-col gap-3.5">
            <Field
              label={ui.offerTo}
              hint={ui.offerToHint}
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="client@example.com"
              value={to}
              onChange={setTo}
              disabled={busy}
              // Only once there is something to be wrong about: a red border
              // on an untouched field is an accusation, not a hint.
              invalid={to.trim().length > 0 && !emailLooksRight}
            />

            <SelectField
              label={ui.offerProject}
              value={slug}
              choices={projectChoices}
              onChange={onProjectChange}
              disabled={busy}
            />

            <SelectField
              label={ui.offerLocale}
              hint={ui.offerLocaleHint}
              value={locale}
              choices={localeChoices}
              onChange={(value) => setLocale(value as Locale)}
              disabled={busy}
            />

            <SelectField
              label={ui.offerPlan}
              hint={ui.offerPlanHint}
              value={planValue}
              choices={planChoices}
              onChange={setPlanValue}
              disabled={busy || (project?.plans.length ?? 0) === 0}
            />

            <label className="block">
              <FieldLabel
                aside={
                  <span className="text-petrol/45 tabular-nums">
                    {note.length}/2000
                  </span>
                }
              >
                {ui.offerNote}
              </FieldLabel>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value.slice(0, 2000))}
                rows={5}
                disabled={busy}
                placeholder={ui.offerNotePlaceholder}
                className="mt-1 w-full resize-y rounded-md border border-rule bg-surface px-2.5 py-2 text-[0.83rem] leading-relaxed text-petrol outline-none transition-colors placeholder:text-petrol/35 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <FieldHint>{ui.offerNoteHint}</FieldHint>
            </label>
          </div>
        </SectionCard>

        {phase.at === "error" && (
          <Callout tone="danger">{phase.message}</Callout>
        )}

        <div className="flex flex-col gap-2">
          <Button
            onClick={() => void send()}
            disabled={!canSend}
            icon={<Send className="size-3.5" />}
          >
            {busy ? ui.offerSending : ui.offerSend}
          </Button>
          <p className="text-[0.72rem] leading-snug text-petrol/55">
            {ui.offerReplyNote}
            {user?.email && (
              <span className="text-petrol/75"> ({user.email})</span>
            )}
          </p>
        </div>
      </div>

      <SectionCard
        title={ui.offerPreview}
        icon={<Mail className="size-4" />}
        hint={ui.offerPreviewNote}
      >
        {composed && (
          <>
            <p className="mb-2 truncate text-[0.8rem] font-medium text-petrol">
              {composed.subject}
            </p>
            {/*
             * `sandbox` with no permissions: the preview is inert. There is
             * no script in the document to run, and a link inside it must not
             * be able to navigate the panel out from under the broker.
             */}
            <iframe
              title={ui.offerPreview}
              srcDoc={composed.html}
              sandbox=""
              className={cn(
                "h-[34rem] w-full rounded-md border border-rule bg-white",
                busy && "opacity-55",
              )}
            />
          </>
        )}
      </SectionCard>
    </div>
  );
}
