"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Save,
  TrendingUp,
  Undo2,
} from "lucide-react";
import {
  readSettingsOnce,
  saveSettings,
} from "@/lib/firebase/settings-admin";
import {
  DEFAULT_SETTINGS,
  gelFromUsd,
  parseSettings,
  sameSettings,
  type SiteSettings,
} from "@/lib/settings";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Field } from "./field";
import { formatWhen, ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";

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
  };
}

/** The price the preview quotes — the cheapest studio in the portfolio. */
const SAMPLE_USD = 89_000;

export function SettingsForm() {
  const { user } = useAuth();

  const [saved, setSaved] = useState<SiteSettings | null>(null);
  const [draft, setDraft] = useState<Draft>(toDraft(DEFAULT_SETTINGS));
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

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

  // The rate is the one field where a silent fallback would mislead: the
  // broker types 27 by mistake, the parser keeps 2.7, and nothing said so.
  const rateRejected =
    draft.usdToGel.trim() !== "" &&
    parsed.usdToGel !== Number(draft.usdToGel.replace(",", "."));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy || !dirty) return;

    setBusy(true);
    setError(null);
    try {
      await saveSettings(parsed, user.uid);
      setSaved(parsed);
      setDraft(toDraft(parsed));
      setUpdatedAt(new Date());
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

  if (loading) {
    return (
      <p className="rounded-2xl border border-rule bg-surface px-6 py-14 text-center text-[0.85rem] text-petrol/60">
        {ui.loading}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl">
      <Section icon={<TrendingUp className="size-3.5" />} title={ui.settingsRate}>
        <Field
          label={ui.settingsRateLabel}
          hint={ui.settingsRateHint}
          value={draft.usdToGel}
          onChange={(value) => set("usdToGel", value)}
          inputMode="decimal"
          placeholder="2.70"
          disabled={busy}
          required
        />

        {rateRejected && (
          <p className="mt-2 flex items-center gap-2 text-[0.75rem] text-brand-700">
            <AlertTriangle className="size-3.5 shrink-0" />
            {ui.settingsInvalidRate}
          </p>
        )}

        {/* The effect of the field, spelled out. A rate is abstract; the line
            a visitor reads under the price is not. */}
        <div className="mt-5 rounded-xl border border-rule bg-surface-2 px-4 py-3.5">
          <p className="eyebrow text-[0.6rem] text-petrol/60">
            {ui.settingsPreview}
          </p>
          <p className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-display text-[1.35rem] leading-none text-petrol tabular-nums">
              ${formatAmount(SAMPLE_USD)}
            </span>
            <span className="text-[0.85rem] leading-none text-petrol/70 tabular-nums">
              ≈ ₾{formatAmount(gelFromUsd(SAMPLE_USD, parsed.usdToGel))}
            </span>
          </p>
        </div>
      </Section>

      <Section
        icon={<Phone className="size-3.5" />}
        title={ui.settingsContact}
        className="mt-10"
      >
        <div className="flex flex-col gap-5">
          <Field
            label={ui.settingsPhoneE164}
            hint={ui.settingsPhoneE164Hint}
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
            value={draft.phoneDisplay}
            onChange={(value) => set("phoneDisplay", value)}
            placeholder="501 000 466"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsPhoneIntl}
            hint={ui.settingsPhoneIntlHint}
            value={draft.phoneIntl}
            onChange={(value) => set("phoneIntl", value)}
            placeholder="+995 501 00 04 66"
            disabled={busy}
            required
          />
          <Field
            label={ui.settingsPhoneAlt}
            hint={ui.settingsPhoneAltHint}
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
      </Section>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <p className="mt-7 flex items-center gap-2.5 rounded-xl border border-brand-600/30 bg-brand-600/8 px-4 py-3 text-[0.8rem] text-brand-700">
              <AlertTriangle className="size-4 shrink-0" />
              {error}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-9 flex flex-wrap items-center gap-3 border-t border-rule pt-7">
        <button
          type="submit"
          disabled={busy || !dirty}
          className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-6 py-3 text-[0.84rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Save className="size-4" />
          {busy ? ui.saving : ui.save}
        </button>

        {dirty && !busy && (
          <button
            type="button"
            onClick={() => {
              if (saved) setDraft(toDraft(saved));
              setJustSaved(false);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rule px-4 py-3 text-[0.8rem] text-petrol/75 transition-colors duration-300 hover:border-petrol/30 hover:text-petrol"
          >
            <Undo2 className="size-3.5" />
            {ui.revert}
          </button>
        )}

        <AnimatePresence>
          {justSaved && !dirty && (
            <motion.span
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-2 text-[0.8rem] text-[#1a6b43] dark:text-[#7fe0b0]"
            >
              <Check className="size-4" />
              {ui.saved}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Expectation-setting, not decoration: the site is prerendered, so a
          saved value is not on it a second later and the broker should not be
          refreshing the homepage wondering why. */}
      <p className="mt-6 flex items-start gap-2.5 text-[0.76rem] leading-relaxed text-petrol/60">
        <Clock className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        <span>
          {refresh === "refreshed" ? ui.siteRefreshed : ui.settingsPropagation}
          {updatedAt && (
            <>
              {" · "}
              {ui.settingsUpdated}: {formatWhen(updatedAt)}
            </>
          )}
        </span>
      </p>
    </form>
  );
}

function Section({
  icon,
  title,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(className)}>
      <h2 className="eyebrow flex items-center gap-2 text-petrol/70">
        <span className="text-brand-600">{icon}</span>
        {title}
      </h2>
      <div className="mt-5 rounded-2xl border border-rule bg-surface px-5 py-6 sm:px-7 sm:py-7">
        {children}
      </div>
    </section>
  );
}
