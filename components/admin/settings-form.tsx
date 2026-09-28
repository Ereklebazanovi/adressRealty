"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Clock,
  FileCode2,
  Mail,
  MessageCircle,
  Phone,
  Save,
  Share2,
  TrendingUp,
  Undo2,
} from "lucide-react";
import { readSettingsOnce, saveSettings } from "@/lib/firebase/settings-admin";
import type { FxRates } from "@/lib/fx";
import {
  DEFAULT_SETTINGS,
  gelFromUsd,
  parseSettings,
  sameSettings,
  whatsappHref,
  type SiteSettings,
} from "@/lib/settings";
import { formatAmount } from "@/lib/utils";
import { Field } from "./field";
import { Button, Callout, EmptyState, SectionCard } from "./ui";
import { formatWhen, ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";
import { RefreshSiteButton } from "./refresh-button";

/**
 * The settings form.
 *
 * Values are held as strings while the broker types — a numeric input bound
 * to a number cannot hold "2." on the way to "2.75", and coercing on every
 * keystroke fights the cursor. They go through `parseSettings` on save, which
 * is the same validation the public site reads through, so the database
 * cannot end up holding a rate the site would refuse to display.
 */

type Draft = {
  usdToGel: string;
  phoneE164: string;
  phoneDisplay: string;
  phoneIntl: string;
  phoneAltIntl: string;
  whatsappE164: string;
  email: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  linkedinUrl: string;
};

function toDraft(settings: SiteSettings): Draft {
  return {
    usdToGel: String(settings.usdToGel),
    phoneE164: settings.phoneE164,
    phoneDisplay: settings.phoneDisplay,
    phoneIntl: settings.phoneIntl,
    phoneAltIntl: settings.phoneAltIntl,
    whatsappE164: settings.whatsappE164,
    email: settings.email,
    instagramUrl: settings.instagramUrl,
    facebookUrl: settings.facebookUrl,
    tiktokUrl: settings.tiktokUrl,
    youtubeUrl: settings.youtubeUrl,
    linkedinUrl: settings.linkedinUrl,
  };
}

/** The price the preview quotes — the cheapest studio in the portfolio. */
const SAMPLE_USD = 89_000;

/**
 * Where one field's value came from, said out loud.
 *
 * The whole screen reads identically whether a value is the one the site is
 * serving or the one the repo would serve if the stored document vanished,
 * because `parseSettings` fills the gaps and nothing marked the difference.
 * That is the single question this screen was asked most - "which number is
 * actually live?" - and it had no answer on it.
 *
 * Only the fallback is labelled. A badge on all seven would be noise, and the
 * ordinary state is that everything is stored; the exception is what needs
 * naming.
 */
function Source({ live }: { live: boolean }) {
  if (live) return null;
  return (
    <span
      title={ui.settingsFromCodeHint}
      className="inline-flex items-center gap-1 rounded border border-amber-700/30 bg-amber-700/10 px-1.5 py-0.5 text-[0.66rem] font-medium text-amber-800 dark:border-[#e5b64a]/35 dark:bg-[#e5b64a]/12 dark:text-[#eec872]"
    >
      <FileCode2 className="size-3" />
      {ui.settingsFromCode}
    </span>
  );
}

/** NBG's day, as the office reads a calendar. */
const nbgDay = (iso: string) =>
  iso
    ? new Intl.DateTimeFormat("ka-GE", {
        dateStyle: "medium",
        timeZone: "Asia/Tbilisi",
      }).format(new Date(iso))
    : "";

export function SettingsForm({
  nbg,
}: {
  /** Today's National Bank rates, read by the page on the server. */
  nbg: FxRates | null;
}) {
  const { user } = useAuth();

  const [saved, setSaved] = useState<SiteSettings | null>(null);
  const [draft, setDraft] = useState<Draft>(toDraft(DEFAULT_SETTINGS));
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  /**
   * Which fields the live document actually holds.
   *
   * Everything else on this form is a value from the repo, shown because
   * `parseSettings` fills gaps - correct behaviour, and invisible until now.
   * A broker could not tell the number the site is serving from the number it
   * would serve if the document vanished, which is the confusion this screen
   * produced most.
   */
  const [storedKeys, setStoredKeys] = useState<ReadonlySet<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [refresh, setRefresh] = useState<"refreshed" | "delayed" | null>(null);

  useEffect(() => {
    let alive = true;
    readSettingsOnce()
      .then((record) => {
        if (!alive) return;
        setSaved(record.settings);
        setDraft(toDraft(record.settings));
        setUpdatedAt(record.updatedAt);
        setStoredKeys(record.storedKeys);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        // The gate already handles "not signed in"; this is a genuine read
        // failure, and the defaults on screen are still correct values.
        setError(ui.settingsLoadError);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const set = <K extends keyof Draft>(key: K, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setJustSaved(false);
    setRefresh(null);
  };

  // What would actually be written. Comparing against this rather than
  // against the raw draft means retyping "2.70" as "2.7" is not a change.
  const parsed = parseSettings({
    ...draft,
    usdToGel: draft.usdToGel.replace(",", "."),
  });
  const dirty = saved ? !sameSettings(parsed, saved) : false;
  const invalidSocial = ([
    "instagramUrl", "facebookUrl", "tiktokUrl", "youtubeUrl", "linkedinUrl",
  ] as const).some((key) => Boolean(draft[key].trim()) && !parsed[key]);

  // The rate is the one field where a silent fallback would mislead: the
  // broker types 27 by mistake, the parser keeps 2.7, and nothing said so.
  const rateRejected =
    draft.usdToGel.trim() !== "" &&
    parsed.usdToGel !== Number(draft.usdToGel.replace(",", "."));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy || !dirty || invalidSocial) return;

    setBusy(true);
    setError(null);
    try {
      await saveSettings(parsed, user.uid);
      setSaved(parsed);
      setDraft(toDraft(parsed));
      setUpdatedAt(new Date());
      // A save writes every key, so nothing on this form is a fallback any
      // more. Marking them live here rather than re-reading keeps the badges
      // honest without a second round trip.
      setStoredKeys(new Set(Object.keys(parsed)));
      setJustSaved(true);
      // Same reasoning as the project editor: the site is prerendered, so a
      // save is not yet a change a visitor can see.
      setRefresh(await refreshSite(user));
    } catch {
      setError(ui.settingsSaveError);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <EmptyState text={ui.loading} />;

  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-4">
      <SectionCard
        icon={<TrendingUp className="size-3.5" />}
        title={ui.settingsRate}
      >
        {/* Above the field, so the number the site actually uses is the
            first one read and the fallback cannot be mistaken for it. */}
        <Callout
          tone={nbg ? "success" : "info"}
          icon={nbg ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
          className="mb-3"
        >
          {nbg
            ? ui.settingsNbgLive(nbg.gelPer.USD.toFixed(4), nbgDay(nbg.validFrom))
            : ui.settingsNbgDown}
        </Callout>

        <Field
          label={ui.settingsRateLabel}
          hint={ui.settingsRateHint}
          aside={<Source live={storedKeys.has("usdToGel")} />}
          value={draft.usdToGel}
          onChange={(value) => set("usdToGel", value)}
          inputMode="decimal"
          placeholder="2.70"
          disabled={busy}
          invalid={rateRejected}
          required
        />

        {rateRejected && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[0.74rem] text-danger">
            <AlertTriangle className="size-3.5 shrink-0" />
            {ui.settingsInvalidRate}
          </p>
        )}

        {/* The effect of the field, spelled out. A rate is abstract; the line
            a visitor reads under the price is not. */}
        <div className="mt-3 rounded-md border border-rule bg-surface-2 px-3 py-2.5">
          <p className="text-[0.7rem] font-medium text-petrol/70">
            {ui.settingsPreview}
          </p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[1.1rem] leading-none font-semibold text-petrol tabular-nums">
              ${formatAmount(SAMPLE_USD)}
            </span>
            <span className="text-[0.82rem] leading-none text-petrol/70 tabular-nums">
              {/* What a visitor sees today: the live rate while NBG answers. */}
              ≈ ₾{formatAmount(gelFromUsd(SAMPLE_USD, nbg?.gelPer.USD ?? parsed.usdToGel))}
            </span>
          </p>
        </div>
      </SectionCard>

      <SectionCard icon={<Phone className="size-3.5" />} title={ui.settingsContact}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={ui.settingsPhoneE164}
            hint={ui.settingsPhoneE164Hint}
            aside={<Source live={storedKeys.has("phoneE164")} />}
            icon={<Phone className="size-3.5" />}
            value={draft.phoneE164}
            onChange={(value) => set("phoneE164", value)}
            inputMode="tel"
            placeholder="995501000466"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsPhoneDisplay}
            hint={ui.settingsPhoneDisplayHint}
            aside={<Source live={storedKeys.has("phoneDisplay")} />}
            value={draft.phoneDisplay}
            onChange={(value) => set("phoneDisplay", value)}
            placeholder="501 000 466"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsPhoneIntl}
            hint={ui.settingsPhoneIntlHint}
            aside={<Source live={storedKeys.has("phoneIntl")} />}
            value={draft.phoneIntl}
            onChange={(value) => set("phoneIntl", value)}
            placeholder="+995 501 00 04 66"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsPhoneAlt}
            hint={ui.settingsPhoneAltHint}
            aside={<Source live={storedKeys.has("phoneAltIntl")} />}
            icon={<Phone className="size-3.5" />}
            value={draft.phoneAltIntl}
            onChange={(value) => set("phoneAltIntl", value)}
            inputMode="tel"
            placeholder="+995 592 00 04 66"
            disabled={busy}
          />
          <Field
            label={ui.settingsWhatsapp}
            hint={ui.settingsWhatsappHint}
            aside={<Source live={storedKeys.has("whatsappE164")} />}
            icon={<MessageCircle className="size-3.5" />}
            value={draft.whatsappE164}
            onChange={(value) => set("whatsappE164", value)}
            inputMode="tel"
            placeholder="995501000466"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsEmail}
            aside={<Source live={storedKeys.has("email")} />}
            icon={<Mail className="size-3.5" />}
            type="email"
            value={draft.email}
            onChange={(value) => set("email", value)}
            inputMode="email"
            placeholder="info@adressrealty.com"
            disabled={busy}
            required
          />
        </div>

        {/*
         * The one field on this screen whose value cannot be checked by
         * reading it.
         *
         * A phone number printed on a button is verified by looking at it; a
         * WhatsApp number is twelve digits that either open the office's chat
         * or somebody else's, and the difference is invisible until a client
         * is already talking to the wrong person. This is the test: press it,
         * see whose thread opens.
         *
         * It follows `parsed` rather than the raw draft, so it points where
         * the site will actually point once this is saved - including when
         * the typed value is rejected and the stored one stands.
         */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-rule bg-surface-2 px-3 py-2.5">
          <span className="text-[0.72rem] text-petrol/70">
            {ui.settingsWhatsappTest}
          </span>
          <a
            href={whatsappHref(parsed)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-brand-700 tabular-nums hover:underline"
          >
            <MessageCircle className="size-3.5" />+{parsed.whatsappE164}
          </a>
        </div>
      </SectionCard>

      <SectionCard icon={<Share2 className="size-3.5" />} title={ui.settingsSocial}>
        <p className="mb-3 text-[0.76rem] text-petrol/70">{ui.settingsSocialHint}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Instagram" value={draft.instagramUrl} onChange={(value) => set("instagramUrl", value)} placeholder="https://instagram.com/..." disabled={busy} invalid={Boolean(draft.instagramUrl.trim()) && !parsed.instagramUrl} />
          <Field label="Facebook" value={draft.facebookUrl} onChange={(value) => set("facebookUrl", value)} placeholder="https://facebook.com/..." disabled={busy} invalid={Boolean(draft.facebookUrl.trim()) && !parsed.facebookUrl} />
          <Field label="TikTok" value={draft.tiktokUrl} onChange={(value) => set("tiktokUrl", value)} placeholder="https://tiktok.com/@..." disabled={busy} invalid={Boolean(draft.tiktokUrl.trim()) && !parsed.tiktokUrl} />
          <Field label="YouTube" value={draft.youtubeUrl} onChange={(value) => set("youtubeUrl", value)} placeholder="https://youtube.com/@..." disabled={busy} invalid={Boolean(draft.youtubeUrl.trim()) && !parsed.youtubeUrl} />
          <Field label="LinkedIn" value={draft.linkedinUrl} onChange={(value) => set("linkedinUrl", value)} placeholder="https://linkedin.com/company/..." disabled={busy} invalid={Boolean(draft.linkedinUrl.trim()) && !parsed.linkedinUrl} />
        </div>
        {invalidSocial && <Callout tone="danger" className="mt-3">{ui.settingsSocialInvalid}</Callout>}
      </SectionCard>

      {error && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {error}
        </Callout>
      )}

      {/*
       * The action bar sticks to the bottom of the viewport.
       *
       * The form is taller than a laptop screen, and the one thing a broker
       * must always be able to reach is the save button — scrolling back down
       * to find it is how an edit gets abandoned half-made.
       */}
      <div className="sticky bottom-3 flex flex-wrap items-center gap-2 rounded-lg border border-rule bg-surface/95 px-3 py-2.5 backdrop-blur-sm">
        <Button
          type="submit"
          variant="primary"
          disabled={busy || !dirty || invalidSocial}
          busy={busy}
          icon={<Save className="size-4" />}
        >
          {busy ? ui.saving : ui.saveSettings}
        </Button>

        {dirty && !busy && (
          <Button
            onClick={() => {
              if (saved) setDraft(toDraft(saved));
              setJustSaved(false);
            }}
            icon={<Undo2 className="size-3.5" />}
          >
            {ui.revert}
          </Button>
        )}

        {justSaved && !dirty && (
          <span className="inline-flex items-center gap-1.5 text-[0.78rem] text-[#15803d] dark:text-[#6ee7a0]">
            <Check className="size-4" />
            {ui.saved}
          </span>
        )}

        {/* Expectation-setting, not decoration: the site is prerendered, so a
            saved value is not on it a second later and the broker should not
            be refreshing the homepage wondering why. */}
        <span className="ml-auto flex items-center gap-1.5 text-[0.72rem] text-petrol/70">
          <Clock className="size-3.5 shrink-0" />
          <span>
            {refresh === "refreshed" ? ui.siteRefreshed : ui.settingsPropagation}
            {updatedAt && (
              <>
                {" · "}
                {ui.settingsUpdated}: {formatWhen(updatedAt)}
              </>
            )}
          </span>
        </span>
      </div>

      {/*
       * "Clear the cache", moved here off the panel's toolbar.
       *
       * It used to sit in the header on every screen, where it read as
       * something a broker was expected to press - and it is not: every save
       * already calls `/api/revalidate` on its own. It exists only for the
       * case that call quietly failed, which is a troubleshooting act, and
       * this is the troubleshooting screen. Beside the link to /admin/reset
       * is exactly the company it belongs in.
       */}
      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-3">
        <RefreshSiteButton />
        <p className="text-[0.72rem] text-petrol/70">{ui.refreshSiteHint}</p>
      </div>

      {/* The only signpost to /admin/reset, which is otherwise unlisted. A
          muted line rather than a button: it should be findable by somebody
          who is looking for it and invisible to somebody who is not. */}
      <p className="text-[0.72rem] text-petrol/70">
        <Link
          href="/admin/reset"
          className="underline underline-offset-2 transition-colors hover:text-danger"
        >
          {ui.resetLink}
        </Link>
      </p>
    </form>
  );
}
