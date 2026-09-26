"use client";

import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { Field, PhoneField } from "@/components/site/lead-form";
import {
  LeadQualifiers,
  NO_QUALIFIERS,
  qualifierPayload,
  type LeadQualifierValues,
} from "@/components/site/lead-qualifiers";
import { dict, fill } from "@/lib/dictionary";
import type { LeadInput } from "@/lib/leads";
import { cn } from "@/lib/utils";

type Intent = "request" | "paid";

/**
 * The VIP page's one form, for both of its moments: before the terms are
 * agreed ("I want access") and after the transfer ("I have paid").
 *
 * One form rather than two because the visitor is the same person on two
 * visits, and a page with two forms asks them to work out which is theirs.
 * The choice is the first control and it decides everything downstream: the
 * lead's placement (`vip_request` or `vip_paid`, which the office reads in
 * the subject line), the extra field, and what the thank-you promises.
 *
 * "I want access" starts selected. It is the harmless answer - a sales call
 * - where the other one tells the office to go and look for money, and it is
 * on screen, one tap from being changed, which is the difference from the
 * silent defaults this codebase refuses elsewhere.
 *
 * The payer's name is asked for separately from the contact name because
 * they differ often enough to matter - a company, a spouse, a transliteration
 * - and it is the only thing the office can find a transfer by. It is not
 * required: somebody who leaves it blank has still told us to look.
 */
export function VipAccessForm({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const pathname = usePathname();
  const fieldId = useId();

  const [intent, setIntent] = useState<Intent>("request");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [payer, setPayer] = useState("");
  const [email, setEmail] = useState("");
  const [qualifiers, setQualifiers] = useState<LeadQualifierValues>(NO_QUALIFIERS);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const busy = state === "sending";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim() || !phone.trim()) {
      setError(t(dict.form.errorRequired));
      return;
    }
    setState("sending");
    setError(null);

    const message =
      intent === "paid"
        ? fill(t(dict.vip.messagePaid), { name: payer.trim() || name.trim() })
        : t(dict.vip.messageRequest);

    const payload: LeadInput = {
      channel: "form",
      placement: intent === "paid" ? "vip_paid" : "vip_request",
      locale,
      path: pathname,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      // No consent tick on this form: an address given here is for the
      // membership conversation, not a mailing list.
      consent: false,
      message,
      ...qualifierPayload(qualifiers),
    };

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState("sent");
    } catch {
      setState("idle");
      setError(t(dict.form.errorFailed));
    }
  }

  if (state === "sent") {
    return (
      <div className={cn("rounded-2xl border border-rule bg-surface p-6 sm:p-10", className)}>
        <span className="inline-flex size-11 items-center justify-center rounded-full border border-brand-600/30 bg-brand-600/10 text-brand-600">
          <Check className="size-5" />
        </span>
        <h3 className="mt-6 font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
          {t(dict.form.successTitle)}
        </h3>
        <p className="mt-4 max-w-md text-[0.9rem] leading-[1.7] text-petrol/80">
          {t(intent === "paid" ? dict.vip.successPaid : dict.vip.successRequest)}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className={cn("rounded-2xl border border-rule bg-surface p-6 sm:p-10", className)}
    >
      <h3 className="font-display text-[1.5rem] leading-tight font-medium text-petrol sm:text-[1.8rem]">
        {t(dict.vip.formTitle)}
      </h3>

      <div
        role="group"
        aria-label={t(dict.vip.intentLabel)}
        className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-rule bg-ivory p-1"
      >
        {(["request", "paid"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={intent === value}
            onClick={() => setIntent(value)}
            disabled={busy}
            className={cn(
              "rounded-lg px-3 py-2.5 text-[0.82rem] leading-tight transition-colors duration-200",
              intent === value
                ? "bg-surface font-medium text-petrol shadow-sm"
                : "text-petrol/75 hover:text-petrol",
            )}
          >
            {t(value === "paid" ? dict.vip.intentPaid : dict.vip.intentRequest)}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field
          id={`${fieldId}-name`}
          label={t(dict.form.name)}
          value={name}
          onChange={setName}
          autoComplete="name"
          disabled={busy}
          required
        />
        <PhoneField
          id={`${fieldId}-phone`}
          label={t(dict.form.phone)}
          onChange={setPhone}
          locale={locale}
          disabled={busy}
        />
      </div>

      {intent === "paid" && (
        <div className="mt-4">
          <Field
            id={`${fieldId}-payer`}
            label={t(dict.vip.payerName)}
            value={payer}
            onChange={setPayer}
            disabled={busy}
          />
          <p className="mt-2 text-[0.76rem] leading-relaxed text-petrol/70">
            {t(dict.vip.payerNameHint)}
          </p>
        </div>
      )}

      <LeadQualifiers
        value={qualifiers}
        onChange={setQualifiers}
        disabled={busy}
        className="mt-6"
      />

      <div className="mt-5">
        <Field
          id={`${fieldId}-email`}
          label={t(dict.form.email)}
          value={email}
          onChange={setEmail}
          type="email"
          inputMode="email"
          autoComplete="email"
          disabled={busy}
        />
      </div>

      {error && (
        <p role="alert" className="mt-5 text-[0.82rem] leading-relaxed text-brand-700">
          {error}
        </p>
      )}

      <div className="mt-7 flex flex-col items-start gap-4">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-brand-600 px-8 py-4 text-[0.88rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:opacity-70 sm:w-auto"
        >
          {busy ? t(dict.form.sending) : t(dict.form.submit)}
        </button>
        <p className="text-[0.74rem] leading-relaxed text-petrol/70">{t(dict.form.note)}</p>
      </div>
    </form>
  );
}
