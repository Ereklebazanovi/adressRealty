"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Mail, RotateCcw, Send, User, Users } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import type { Project } from "@/lib/data";
import { locales, localeMeta, pick, sourceLocale, type Locale, type Localized } from "@/lib/i18n";
import { composeOffer } from "@/lib/offer-email";
import { composeWhatsappOffer, WHATSAPP_LIMIT } from "@/lib/offer-whatsapp";
import {
  contactWhatsappHref,
  isPhoneish,
  normalizePhone,
  MAX_BATCH,
} from "@/lib/contacts";
import { countOffersToday, DAILY_QUOTA } from "@/lib/firebase/offers-admin";
import { cn, formatAmount } from "@/lib/utils";
import { Field, FieldHint, FieldLabel } from "./field";
import { SelectField, type Choice } from "./controls";
import { PhoneField } from "./phone-field";
import {
  Button,
  buttonClass,
  Callout,
  ChoiceRow,
  EmptyState,
  SectionCard,
  Step,
} from "./ui";
import { OfferGroup, type GroupSelection } from "./offer-group";
import { OfferWhatsapp } from "./offer-whatsapp";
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
const EMPTY_WA_DRAFTS: Partial<Localized> = {};

type Mode = "single" | "group";

/**
 * Email or WhatsApp, and the two are not symmetrical.
 *
 * Email leaves the building: the server composes it, Resend delivers it, it
 * costs a slot in a daily quota shared with the lead alerts, and it cannot be
 * recalled. WhatsApp does none of that - the panel builds a `wa.me` link and
 * a person presses send inside the app. So the whole apparatus on the email
 * side (the quota, the confirmation step, the reply-to note, the unsubscribe
 * footer) is absent on the other, not because it was skipped but because
 * there is nothing for it to protect.
 */
type Channel = "email" | "whatsapp";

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

  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [mode, setMode] = useState<Mode>("single");
  const [to, setTo] = useState("");
  /** The WhatsApp number in single mode, as the broker types it. */
  const [toPhone, setToPhone] = useState("");
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const [locale, setLocale] = useState<Locale>("az");
  const [planValue, setPlanValue] = useState(WHOLE_PROJECT);
  const [note, setNote] = useState("");
  /** Drafts stay with their project and apartment when a broker compares options. */
  const [waDraftsByOffer, setWaDraftsByOffer] = useState<
    Record<string, Partial<Localized>>
  >({});
  const [group, setGroup] = useState<GroupSelection>(EMPTY_GROUP);
  const [previewLocale, setPreviewLocale] = useState<Locale | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: "idle" });
  const [sentToday, setSentToday] = useState<number | null>(null);
  const waContext = `${slug}:${planValue}`;
  const waDrafts = waDraftsByOffer[waContext] ?? EMPTY_WA_DRAFTS;

  function setWaDraft(forLocale: Locale, value: string | null) {
    setWaDraftsByOffer((current) => {
      const drafts = { ...(current[waContext] ?? EMPTY_WA_DRAFTS) };
      if (value === null) delete drafts[forLocale];
      else drafts[forLocale] = value;
      return { ...current, [waContext]: drafts };
    });
  }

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
    channel === "whatsapp"
      ? [...locales]
      : mode === "single"
        ? [locale]
        : group.localesInUse;

  // Switching between a typed number and the contact book kept nothing of
  // the language on screen: the preview jumped from the number's language to
  // Georgian (the user, 2026-10-19). The group preview now starts from the
  // same language until a tab is chosen.
  const shownLocale =
    channel === "whatsapp" && mode === "single"
      ? locale
      : previewLocale && previewLocales.includes(previewLocale)
        ? previewLocale
        : channel === "whatsapp"
          ? locale
          : (previewLocales[0] ?? null);

  /**
   * The message one contact would receive, for the list to hang links on.
   *
   * Passed down rather than composed inside `OfferWhatsapp`, so that screen
   * never has to know about projects, plans or notes - and so the preview and
   * the fifty links are provably the same text.
   */
  const composeForContact = useCallback(
    (forLocale: Locale, recipientName: string | null) =>
      project
        ? (waDrafts[forLocale] ??
          composeWhatsappOffer({
            project,
            locale: forLocale,
            plan,
            note: null,
            recipientName,
          }))
        : "",
    [project, plan, waDrafts],
  );

  /*
   * Previewed without a name, unlike the email.
   *
   * The email preview borrows a real recipient's name because its greeting
   * sits in a formal block a broker is checking the look of. Here the
   * difference between the two greetings is one word in a two-line message,
   * and the list below composes each contact's own - so a preview that picked
   * somebody at random would imply a choice the screen is not making. The
   * hint says where the name goes.
   */
  const composedWa = useMemo(
    () =>
      project && shownLocale
        ? composeForContact(shownLocale, null)
        : null,
    [project, shownLocale, composeForContact],
  );
  const waValid =
    Boolean(composedWa?.trim()) &&
    (composedWa?.length ?? 0) <= WHATSAPP_LIMIT;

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
    // A native select holds text only, so VIP is said in the label.
    label: [
      row.name,
      pick(row.location, sourceLocale),
      row.visibility === "vip" ? ui.vipBadge : "",
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  const localeChoices: Choice[] = locales.map((code) => ({
    value: code,
    label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
  }));

  const planChoices: Choice[] = [
    { value: WHOLE_PROJECT, label: ui.offerPlanAny },
    ...(project?.plans ?? []).map((row, index) => ({
      value: String(index),
      // Marked, not hidden: quoting a sold layout as a reference point is a
      // real thing to do, doing it without noticing is not.
      label: `${pick(row.name, sourceLocale)} · ${row.areaSqm} m² · $${formatAmount(row.priceFromUsd)}${row.soldOut ? ` · ${row.boardPlan ? ui.planUnavailable : ui.planSoldOut}` : ""}`,
    })),
  ];

  const emailLooksRight = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to.trim());
  const phoneLooksRight = isPhoneish(toPhone);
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
    setWaDraftsByOffer({});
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
          <p className="mt-1 text-[0.78rem] text-petrol/70">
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
    <div className="space-y-6">
      {/* Channel is the top-level task choice. Inside step one the broker only
          has to decide where the recipient comes from. */}
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={ui.stepChannel}>
        {(
          [
            ["whatsapp", ui.channelWhatsapp, ui.waChannelHint, WhatsAppIcon],
            ["email", ui.channelEmail, ui.emailChannelHint, Mail],
          ] as const
        ).map(([value, label, hint, Icon]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setChannel(value);
              setPhase({ at: "idle" });
            }}
            disabled={busy}
            aria-pressed={channel === value}
            className={cn(
              "flex min-h-16 items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:opacity-55",
              channel === value
                ? "border-brand-600 bg-brand-600/8"
                : "border-rule bg-surface hover:border-petrol/35 hover:bg-surface-2",
            )}
          >
            <Icon className={cn("size-5 shrink-0", channel === value ? "text-brand-600" : "text-petrol/70")} />
            <span className="min-w-0">
              <span className="block text-[0.85rem] font-semibold text-petrol">{label}</span>
              <span className="block text-[0.74rem] leading-relaxed text-petrol/70">{hint}</span>
            </span>
          </button>
        ))}
      </div>

    {/* Steps 1 and 2 in the left track, step 3 in the right. On one column
       they stack in the same order, which is why they are numbered. */}
    <div className="grid gap-6 xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] xl:items-start xl:gap-8">
      <div className="flex flex-col gap-7">
        {/* Step one only asks whether to type an addressee or use the book.
            The channel is selected above because it changes the whole job. */}
        <Step n={1} title={ui.stepWho} hint={ui.stepWhoHint}>
          <ChoiceRow label={ui.stepAddressee}>
            {(
              [
                [
                  "single",
                  channel === "whatsapp"
                    ? ui.modeSinglePhone
                    : ui.modeSingleEmail,
                  User,
                ],
                ["group", ui.modeFromContacts, Users],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setPhase({ at: "idle" });
                }}
                disabled={busy}
                className={cn(
                  "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-[0.8rem] transition-colors disabled:opacity-55",
                  mode === value
                    ? "bg-petrol/8 font-medium text-petrol"
                    : "text-petrol/80 hover:bg-petrol/5 hover:text-petrol",
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </ChoiceRow>

          {mode === "single" ? (
            <div className="flex flex-col gap-3">
              {channel === "email" ? (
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
              ) : (
                <PhoneField
                  label={ui.waPhone}
                  hint={ui.waPhoneHint}
                  value={toPhone}
                  onChange={setToPhone}
                />
              )}
              {channel === "email" && (
                <SelectField
                  label={ui.offerLocale}
                  hint={ui.offerLocaleHint}
                  value={locale}
                  choices={localeChoices}
                  onChange={(value) => setLocale(value as Locale)}
                  disabled={busy}
                />
              )}
            </div>
          ) : channel === "email" ? (
            <OfferGroup disabled={busy} onChange={setGroup} />
          ) : (
            /* The list itself follows the final text (see step 3), but a
               click here that showed nothing read as a broken button
               (the user, 2026-10-19). Say where it went. */
            <Callout tone="info">
              კონტაქტები, თითოეული WhatsApp-ის ღილაკით, ტექსტის ქვემოთ ჩანს.{" "}
              <button type="button" className="font-medium text-brand-700 underline underline-offset-2" onClick={() => document.getElementById("offer-wa-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}>სიაზე გადასვლა</button>
            </Callout>
          )}
        </Step>

        {/* Step two: what the message is about. */}
        <Step n={2} title={ui.stepWhat} hint={ui.stepWhatHint}>
          <SelectField
            label={ui.offerProject}
            hint="VIP პროექტები აქ არ ჩანს: მათ საჯარო გვერდი არ აქვს. VIP კლიენტს პირადი ბმულით უგზავნით (შერჩევა ან VIP ბმული)."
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
            onChange={(value) => {
              setPlanValue(value);
            }}
            disabled={busy || (project?.plans.length ?? 0) === 0}
          />

          {channel === "email" && (
            <label className="block">
              <FieldLabel
                aside={
                  <span className="text-petrol/70 tabular-nums">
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
                className="mt-1 w-full resize-y rounded-md border border-rule bg-surface px-2.5 py-2 text-[0.83rem] leading-relaxed text-petrol outline-none transition-colors placeholder:text-petrol/70 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:opacity-55"
              />
              <FieldHint>{ui.offerNoteHint}</FieldHint>
            </label>
          )}
        </Step>
      </div>

      {/*
       * Step three: read it, then send it — in that order, which is why the
       * action sits under the preview rather than beside the fields. The
       * previous layout put the send button at the bottom of the left column,
       * where a broker could press it without the message ever having been in
       * front of them.
       */}
      <Step n={3} title={channel === "whatsapp" ? ui.waPreview : ui.offerPreview} hint={channel === "whatsapp" ? ui.waPreviewNote : ui.offerPreviewNote}>
        {renderPreviewPane()}

        {channel === "whatsapp" && mode === "group" && (
          /* The queue follows the final text so the broker reads it before
             opening chats; placing a long contact list in step one hid the job. */
          <div id="offer-wa-list" className="scroll-mt-24"><OfferWhatsapp disabled={busy} compose={composeForContact} /></div>
        )}

        {phase.at === "error" && <Callout tone="danger">{phase.message}</Callout>}

        {/*
         * The WhatsApp side ends here.
         *
         * No send button when the addressee came from the contact book - the
         * list above *is* the action, one link per person. No quota, because
         * nothing passes through Resend. No confirmation, because the panel
         * cannot send on its own. Saying that out loud is the whole footer.
         */}
        {channel === "whatsapp" ? (
          <div className="flex flex-col gap-2">
            {mode === "single" &&
              /*
               * A real anchor rather than a button that opens a window: on a
               * phone this is what hands the address to the WhatsApp app, and
               * on a laptop it is what survives a popup blocker. Rendered as
               * a disabled button until there is a number, so the control
               * never exists in a state where pressing it does nothing.
               */
              (project && phoneLooksRight && waValid && composedWa ? (
                <a
                  href={contactWhatsappHref(
                    normalizePhone(toPhone),
                    composedWa,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass("primary")}
                >
                  <WhatsAppIcon className="size-3.5" />
                  {ui.waOpenOne}
                </a>
              ) : (
                <Button disabled icon={<WhatsAppIcon className="size-3.5" />}>
                  {ui.waOpenOne}
                </Button>
              ))}
            <p className="text-[0.72rem] leading-snug text-petrol/70">
              {ui.waNoSend}
            </p>
          </div>
        ) : (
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
              <p className="mt-1 text-[0.72rem] text-petrol/80">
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

          <p className="text-[0.72rem] leading-snug text-petrol/70">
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
              tight ? "font-medium text-danger" : "text-petrol/70",
            )}
          >
            {ui.quotaToday}: {sentToday ?? "?"} / {DAILY_QUOTA}
            {tight && !overQuota && ` · ${ui.quotaTight}`}
          </p>
        </div>
        )}
      </Step>
    </div>
    </div>
  );

  // A render helper keeps the editor mounted while the parent state changes.
  // A component declared inside OfferForm would remount on each keystroke.
  function renderPreviewPane() {
    return (
      <div className="rounded-lg border border-rule bg-surface p-3.5">
        {previewLocales.length > 1 && (
          <div
            className="mb-3 flex flex-wrap gap-1"
            role="group"
            aria-label={channel === "whatsapp" ? ui.waLanguageTabs : ui.groupPreviewTabs}
          >
            {previewLocales.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  if (channel === "whatsapp" && mode === "single") setLocale(code);
                  else setPreviewLocale(code);
                }}
                aria-pressed={code === shownLocale}
                className={cn(
                  "h-8 rounded-md px-3 text-[0.76rem] transition-colors",
                  code === shownLocale
                    ? "bg-petrol font-medium text-ivory"
                    : "bg-surface-2 text-petrol/80 hover:bg-petrol/8 hover:text-petrol",
                )}
              >
                {localeMeta[code].label}
                {channel === "whatsapp" && waDrafts[code] !== undefined && " ·"}
              </button>
            ))}
          </div>
        )}

        {channel === "whatsapp" ? (
          composedWa !== null && shownLocale ? (
            <>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="wa-offer-text"
                  className="text-[0.8rem] font-medium text-petrol"
                >
                  {ui.waEditLabel}
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setWaDraft(shownLocale, null)}
                  disabled={waDrafts[shownLocale] === undefined}
                  icon={<RotateCcw className="size-3.5" />}
                >
                  {ui.waResetTemplate}
                </Button>
              </div>
              <textarea
                id="wa-offer-text"
                lang={localeMeta[shownLocale].htmlLang}
                value={composedWa}
                onChange={(event) =>
                  setWaDraft(shownLocale, event.target.value)
                }
                rows={13}
                maxLength={WHATSAPP_LIMIT}
                spellCheck
                className="w-full resize-y rounded-lg border border-rule bg-surface-2 px-3 py-3 font-sans text-[0.85rem] leading-relaxed text-petrol outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
              />
              <p className="mt-2 text-[0.73rem] leading-relaxed text-petrol/70">
                {ui.waEditHint}
                {mode === "single" && <> {ui.waSingleLanguageHint}</>}
              </p>
              <p
                className={cn(
                  "mt-2 text-right text-[0.72rem] tabular-nums",
                  waValid ? "text-petrol/70" : "font-medium text-danger",
                )}
              >
                {composedWa.length} / {WHATSAPP_LIMIT} {ui.waChars}
              </p>
              {!waValid && <Callout tone="danger">{ui.waTextInvalid}</Callout>}
            </>
          ) : (
            <EmptyState text={ui.groupNone} />
          )
        ) : composed ? (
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
      </div>
    );
  }
}

export { MAX_BATCH };
