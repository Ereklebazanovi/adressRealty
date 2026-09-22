"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Mail, Send, User, Users } from "lucide-react";
import type { Project } from "@/lib/data";
import { locales, localeMeta, pick, sourceLocale, type Locale } from "@/lib/i18n";
import { composeOffer } from "@/lib/offer-email";
import { MAX_BATCH } from "@/lib/contacts";
import { countOffersToday, DAILY_QUOTA } from "@/lib/firebase/offers-admin";
import { cn, formatAmount } from "@/lib/utils";
import { Field, FieldHint, FieldLabel } from "./field";
import { SelectField, type Choice } from "./controls";
import { Button, Callout, EmptyState, SectionCard } from "./ui";
import { OfferGroup, type GroupSelection } from "./offer-group";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * The offer screen, in two modes.
 *
 * The preview is not a mock-up of the email. It is the email: this component
 * and both routes call the same `composeOffer`, so what the broker reads is
 * the document that leaves the building. In group mode there is one preview
 * per language actually in the selection, which is also the only honest way
 * to show what thirty people are about to receive.
 *
 * What is *not* sent from here, in either mode, is the message itself. The
 * request carries a slug, an apartment index, a note and either one address
 * or a list of contact ids; the server reads the project and composes it
 * again. A panel that posted finished HTML would be a way to send anything at
 * all from a verified domain, and one borrowed session would be enough.
 */

const WHOLE_PROJECT = "-1";

type Mode = "single" | "group";

type Phase =
  | { at: "idle" }
  /** A group send waiting for the second press. See `needsConfirm`. */
  | { at: "confirm" }
  | { at: "sending" }
  | { at: "sent"; to: string; count: number; skipped: number }
  | { at: "error"; message: string };

const EMPTY_GROUP: GroupSelection = {
  contacts: [],
  selectedIds: [],
  fallbackLocale: "en",
  localesInUse: [],
  missingLocale: 0,
};

export function OfferForm({
  projects,
  phone,
}: {
  projects: Project[];
  phone: string | null;
}) {
  const { user } = useAuth();

  const [mode, setMode] = useState<Mode>("single");
  const [to, setTo] = useState("");
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const [locale, setLocale] = useState<Locale>("az");
  const [planValue, setPlanValue] = useState(WHOLE_PROJECT);
  const [note, setNote] = useState("");
  const [group, setGroup] = useState<GroupSelection>(EMPTY_GROUP);
  const [previewLocale, setPreviewLocale] = useState<Locale | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: "idle" });
  const [sentToday, setSentToday] = useState<number | null>(null);

  // Read once on mount and again after a send: the number only moves when
  // this screen moves it, so polling would be asking a question whose answer
  // this component already knows it caused.
  const refreshQuota = useCallback(() => {
    void countOffersToday().then(setSentToday);
  }, []);
  useEffect(refreshQuota, [refreshQuota]);

  const project = useMemo(
    () => projects.find((row) => row.slug === slug) ?? null,
    [projects, slug],
  );

  const onProjectChange = (next: string) => {
    setSlug(next);
    // The index is positional: kept across a change it would quietly point at
    // a different apartment in a different building.
    setPlanValue(WHOLE_PROJECT);
  };

  const planIndex = Number(planValue);
  const plan =
    project && planIndex >= 0 ? (project.plans[planIndex] ?? null) : null;

  const brokerName = user?.displayName?.trim() || null;

  /** Which languages the preview should offer tabs for. */
  const previewLocales: Locale[] =
    mode === "single" ? [locale] : group.localesInUse;

  const shownLocale =
    previewLocale && previewLocales.includes(previewLocale)
      ? previewLocale
      : (previewLocales[0] ?? null);

  const composed = useMemo(() => {
    if (!project || !shownLocale) return null;
    return composeOffer({
      project,
      locale: shownLocale,
      plan,
      note,
      brokerName,
      phone,
      // In group mode the preview stands for a real person, so it shows the
      // greeting they will actually get rather than the anonymous one.
      recipientName:
        mode === "group"
          ? (group.contacts.find(
              (contact) => (contact.locale ?? group.fallbackLocale) === shownLocale,
            )?.name ?? null)
          : null,
      // A placeholder: the real link is signed per recipient on the server.
      // Drawn so the footer in the preview matches the footer that is sent.
      unsubscribeUrl: mode === "group" ? "#" : null,
    });
  }, [project, shownLocale, plan, note, brokerName, phone, mode, group]);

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
  const recipients = mode === "single" ? (emailLooksRight ? 1 : 0) : group.selectedIds.length;

  const remaining = sentToday === null ? null : DAILY_QUOTA - sentToday;

  /**
   * Blocked, not merely warned.
   *
   * The free tier's hundred a day is shared with the lead alerts, and those
   * are the one thing on this site that must not stop: an enquiry nobody is
   * told about is a lost client, and it fails silently. A send that would
   * cross the line is refused here rather than allowed with a red number
   * beside it, because the broker paying attention to the number is exactly
   * the broker who did not need the warning.
   *
   * An unknown count fails open. `null` means the read failed - most likely
   * the rules are not published - and refusing to send on "I could not check"
   * would make a missing rule look like an exhausted quota.
   */
  const overQuota = remaining !== null && remaining < recipients;
  const tight = remaining !== null && remaining < recipients * 2;

  const canSend = Boolean(project) && recipients > 0 && !busy && !overQuota;

  /**
   * Group sends ask twice.
   *
   * "Select all" and "send" are two clicks next to each other, and between
   * them sit up to fifty messages that cannot be recalled. A single offer is
   * left alone: one message to one address that the broker just typed is not
   * the thing anyone sends by accident.
   */
  const needsConfirm = mode === "group" && recipients > 1;

  function onSendClick() {
    if (needsConfirm && phase.at !== "confirm") {
      setPhase({ at: "confirm" });
      return;
    }
    void send();
  }

  async function send() {
    if (!user || !project) return;
    setPhase({ at: "sending" });

    try {
      const idToken = await user.getIdToken();
      const shared = {
        projectSlug: project.slug,
        planIndex,
        note,
      };

      const response =
        mode === "single"
          ? await fetch("/api/offers", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ ...shared, to: to.trim(), locale }),
            })
          : await fetch("/api/offers/batch", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                ...shared,
                contactIds: group.selectedIds,
                fallbackLocale: group.fallbackLocale,
              }),
            });

      const body = (await response.json().catch(() => null)) as {
        sent?: number;
        skipped?: number;
        code?: string;
      } | null;

      if (response.ok) {
        setPhase({
          at: "sent",
          to: mode === "single" ? to.trim() : "",
          count: body?.sent ?? 1,
          skipped: body?.skipped ?? 0,
        });
        refreshQuota();
        return;
      }

      setPhase({
        at: "error",
        message:
          body?.code === "no_unsubscribe"
            ? ui.groupNotConfigured
            : response.status === 401 || response.status === 403
              ? ui.offerNoAccess
              : mode === "group"
                ? ui.groupFailed
                : ui.offerFailed,
      });
    } catch {
      setPhase({ at: "error", message: mode === "group" ? ui.groupFailed : ui.offerFailed });
    }
  }

  function reset() {
    setTo("");
    setNote("");
    setPlanValue(WHOLE_PROJECT);
    setPhase({ at: "idle" });
  }

  if (projects.length === 0) return <EmptyState text={ui.offerNoProjects} />;

  if (phase.at === "sent") {
    return (
      <SectionCard title={ui.offerSent} icon={<Check className="size-4" />}>
        <p className="text-[0.85rem] text-petrol/75">
          {phase.to ? (
            <>
              {ui.offerSentBody}{" "}
              <span className="font-medium text-petrol">{phase.to}</span>
            </>
          ) : (
            <>
              {ui.groupSentBody}{" "}
              <span className="font-medium text-petrol">
                {phase.count} {ui.contacts.toLowerCase()}
              </span>
            </>
          )}
        </p>
        {phase.skipped > 0 && (
          <p className="mt-1 text-[0.78rem] text-petrol/55">
            {phase.skipped} {ui.groupSkipped}
          </p>
        )}
        <div className="mt-4">
          <Button onClick={reset}>{ui.offerAnother}</Button>
        </div>
      </SectionCard>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {/* Mode first: it changes what every control below is asking. */}
        <div className="flex gap-1 rounded-md border border-rule bg-surface p-1">
          {(
            [
              ["single", ui.modeSingle, User],
              ["group", ui.modeGroup, Users],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              disabled={busy}
              className={cn(
                "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded text-[0.8rem] transition-colors disabled:opacity-55",
                mode === value
                  ? "bg-petrol/8 font-medium text-petrol"
                  : "text-petrol/60 hover:text-petrol",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        <SectionCard title={ui.offers} icon={<Mail className="size-4" />}>
          <div className="flex flex-col gap-3.5">
            {mode === "single" && (
              <>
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
                  invalid={to.trim().length > 0 && !emailLooksRight}
                />
                <SelectField
                  label={ui.offerLocale}
                  hint={ui.offerLocaleHint}
                  value={locale}
                  choices={localeChoices}
                  onChange={(value) => setLocale(value as Locale)}
                  disabled={busy}
                />
              </>
            )}

            <SelectField
              label={ui.offerProject}
              value={slug}
              choices={projectChoices}
              onChange={onProjectChange}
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
                rows={4}
                disabled={busy}
                placeholder={ui.offerNotePlaceholder}
                className="mt-1 w-full resize-y rounded-md border border-rule bg-surface px-2.5 py-2 text-[0.83rem] leading-relaxed text-petrol outline-none transition-colors placeholder:text-petrol/35 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <FieldHint>{ui.offerNoteHint}</FieldHint>
            </label>
          </div>
        </SectionCard>

        {mode === "group" && <OfferGroup disabled={busy} onChange={setGroup} />}

        {phase.at === "error" && <Callout tone="danger">{phase.message}</Callout>}

        <div className="flex flex-col gap-2">
          {overQuota && (
            <Callout tone="danger">
              {ui.quotaBlocked.replace("{n}", String(remaining ?? 0))}
            </Callout>
          )}

          {phase.at === "confirm" ? (
            /*
             * The confirmation replaces the button rather than floating over
             * it, so the number of people about to be written to is read in
             * the same place the broker was already looking.
             */
            <div className="rounded-md border border-danger/40 bg-danger/5 p-3">
              <p className="text-[0.82rem] leading-snug text-petrol">
                {ui.groupConfirm.replace("{n}", String(recipients))}
              </p>
              <p className="mt-1 text-[0.72rem] text-petrol/60">
                {ui.groupConfirmNote}
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  onClick={() => void send()}
                  icon={<Send className="size-3.5" />}
                >
                  {ui.groupConfirmYes}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setPhase({ at: "idle" })}
                >
                  {ui.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              onClick={onSendClick}
              disabled={!canSend}
              icon={<Send className="size-3.5" />}
            >
              {busy
                ? mode === "group"
                  ? ui.groupSending
                  : ui.offerSending
                : mode === "group"
                  ? `${ui.groupSend} (${recipients})`
                  : ui.offerSend}
            </Button>
          )}

          <p className="text-[0.72rem] leading-snug text-petrol/55">
            {ui.offerReplyNote}
            {user?.email && <span className="text-petrol/75"> ({user.email})</span>}
          </p>

          {/*
           * The quota, beside the button rather than in a settings screen.
           * The free tier's hundred a day is shared with the lead alerts, so
           * a broker who empties it takes the enquiry notifications down too.
           */}
          <p
            className={cn(
              "text-[0.72rem] leading-snug tabular-nums",
              tight ? "font-medium text-danger" : "text-petrol/45",
            )}
          >
            {ui.quotaToday}: {sentToday ?? "?"} / {DAILY_QUOTA}
            {tight && !overQuota && ` · ${ui.quotaTight}`}
          </p>
        </div>
      </div>

      <SectionCard
        title={mode === "group" ? ui.groupPreviewTabs : ui.offerPreview}
        icon={<Mail className="size-4" />}
        hint={ui.offerPreviewNote}
      >
        {previewLocales.length > 1 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {previewLocales.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setPreviewLocale(code)}
                className={cn(
                  "h-7 rounded px-2.5 text-[0.75rem] transition-colors",
                  code === shownLocale
                    ? "bg-petrol/8 font-medium text-petrol"
                    : "text-petrol/55 hover:text-petrol",
                )}
              >
                {localeMeta[code].label}
              </button>
            ))}
          </div>
        )}

        {composed ? (
          <>
            <p className="mb-2 truncate text-[0.8rem] font-medium text-petrol">
              {composed.subject}
            </p>
            {/*
             * `sandbox` with no permissions: the preview is inert. There is no
             * script in the document to run, and a link inside it must not be
             * able to navigate the panel out from under the broker.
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
        ) : (
          <EmptyState text={ui.groupNone} />
        )}
      </SectionCard>
    </div>
  );
}

export { MAX_BATCH };
