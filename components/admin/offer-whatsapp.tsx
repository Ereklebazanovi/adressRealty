"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Search, Users } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { watchContacts } from "@/lib/firebase/contacts-admin";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import { localeMeta, locales, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SelectField, type Choice } from "./controls";
import { FIELD_INPUT, FIELD_SHELL } from "./field";
import { Badge, ButtonLink, Callout, EmptyState, SectionCard } from "./ui";
import { ui } from "./copy";

/**
 * Sending an offer to a group over WhatsApp, which is not sending at all.
 *
 * There is no bulk WhatsApp here and there cannot be: `wa.me` opens one chat
 * with the text already typed, and a person presses send. Real broadcast
 * needs the WhatsApp Business Cloud API - an approved business account,
 * pre-approved templates and a per-message fee - which is a commercial
 * decision rather than a missing feature. So this screen is honest about what
 * it is: **a list to work down**, not a button that fires.
 *
 * That shapes every choice below. There are no selection checkboxes, because
 * nothing is being submitted - every contact with a number is already in the
 * list and the broker works through it. There is no confirmation step, for
 * the same reason: no message leaves until somebody presses send inside
 * WhatsApp, so there is nothing to be protected from. And there is no ceiling
 * - `MAX_BATCH` exists because Resend's free tier is a hundred a day shared
 * with the lead alerts, and none of that applies to a link.
 *
 * What it does carry over from the email screen is the language question. A
 * contact without one is written to in the fallback chosen here, once, for
 * the whole list, with the tally on screen - the same decision, deferred to
 * the same moment, for the same reason.
 */

export type WhatsappSelection = {
  /** Every language the list will actually be written in. */
  localesInUse: Locale[];
  fallbackLocale: Locale;
  /** How many contacts can be reached this way at all. */
  total: number;
  opened: number;
};

const localeChoices: Choice[] = locales.map((code) => ({
  value: code,
  label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
}));

export function OfferWhatsapp({
  disabled,
  compose,
  onChange,
}: {
  disabled: boolean;
  /** The message this contact would receive, from the form above. */
  compose: (locale: Locale, recipientName: string | null) => string;
  onChange: (selection: WhatsappSelection) => void;
}) {
  const [rows, setRows] = useState<ContactRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fallback, setFallback] = useState<Locale>("en");
  const [search, setSearch] = useState("");
  /**
   * Which chats have been opened, this session only.
   *
   * Deliberately not written to the contact document. `lastSentAt` means a
   * message was actually delivered, and opening a chat is not that - a broker
   * can open one and close it without typing. A tick that survived a reload
   * would be a claim the panel is in no position to make.
   */
  const [opened, setOpened] = useState<Set<string>>(new Set());

  useEffect(
    () =>
      watchContacts(
        (next) => {
          setRows(
            next.filter((row) => row.phone && !row.unsubscribedAt),
          );
          setError(null);
        },
        () => setError(ui.contactLoadError),
      ),
    [],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows ?? [];
    return (rows ?? []).filter(
      (row) =>
        (row.phone?.includes(needle) ?? false) ||
        (row.name?.toLowerCase().includes(needle) ?? false) ||
        (row.note?.toLowerCase().includes(needle) ?? false),
    );
  }, [rows, search]);

  const tally = useMemo(() => {
    const counts = new Map<Locale, number>();
    for (const row of rows ?? []) {
      const locale = row.locale ?? fallback;
      counts.set(locale, (counts.get(locale) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows, fallback]);

  const missingLocale = (rows ?? []).filter((row) => row.locale === null).length;
  const localesInUse = useMemo(() => tally.map(([locale]) => locale), [tally]);

  const total = rows?.length ?? 0;
  const openedCount = opened.size;

  useEffect(() => {
    onChange({ localesInUse, fallbackLocale: fallback, total, opened: openedCount });
  }, [onChange, localesInUse, fallback, total, openedCount]);

  if (error) return <Callout tone="danger">{error}</Callout>;
  if (!rows) return <EmptyState text={ui.loading} />;
  if (rows.length === 0) {
    return (
      <EmptyState
        text={ui.waNobody}
        action={
          <ButtonLink
            href="/admin/contacts"
            icon={<Users className="size-3.5" />}
          >
            {ui.goToContacts}
          </ButtonLink>
        }
      />
    );
  }

  return (
    <SectionCard
      title={ui.waList}
      icon={<WhatsAppIcon className="size-4" />}
      hint={ui.waListHint}
    >
      <label className={cn(FIELD_SHELL, "border-rule")}>
        <Search className="size-3.5 shrink-0 text-petrol/70" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={ui.colContactName}
          disabled={disabled}
          className={FIELD_INPUT}
        />
      </label>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.75rem]">
        <div className="flex flex-wrap gap-1.5">
          {tally.map(([locale, count]) => (
            <Badge key={locale}>
              {localeMeta[locale].label} {count}
            </Badge>
          ))}
        </div>
        <span className="ml-auto text-petrol/70 tabular-nums">
          {ui.waOpenedCount}: {openedCount} / {total}
        </span>
      </div>

      {missingLocale > 0 && (
        <div className="mt-3 max-w-xs">
          <SelectField
            label={`${missingLocale} ${ui.groupNoLocaleAsk}`}
            value={fallback}
            choices={localeChoices}
            onChange={(value) => setFallback(value as Locale)}
            disabled={disabled}
          />
        </div>
      )}

      <ol className="mt-3 max-h-96 overflow-y-auto rounded-md border border-rule">
        {visible.map((row, index) => {
          const locale = row.locale ?? fallback;
          const done = opened.has(row.id);

          return (
            <li
              key={row.id}
              className={cn(
                "flex items-center gap-2.5 border-b border-rule/60 px-3 py-2 last:border-0 transition-colors",
                done ? "bg-petrol/4" : "hover:bg-petrol/3",
              )}
            >
              {/* The ordinal is the point of the list: it is a queue, and a
                  broker interrupted halfway needs to know where they were. */}
              <span className="w-5 shrink-0 text-right text-[0.7rem] text-petrol/45 tabular-nums">
                {done ? (
                  <Check className="ml-auto size-3.5 text-[#15803d] dark:text-[#4ade80]" />
                ) : (
                  index + 1
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-[0.8rem]",
                    done ? "text-petrol/70" : "text-petrol",
                  )}
                >
                  {row.name ? `${row.name} · ` : ""}
                  <span className="tabular-nums">+{row.phone}</span>
                </span>
                {row.note && (
                  <span className="block truncate text-[0.7rem] text-petrol/70">
                    {row.note}
                  </span>
                )}
              </span>

              <span className="shrink-0 text-[0.72rem] text-petrol/70">
                {localeMeta[locale].label}
              </span>

              {/*
               * A real link, not a button that calls `window.open`. The broker
               * is on a phone as often as a laptop, and a plain href is what
               * hands a `wa.me` address to the WhatsApp app rather than to a
               * blocked popup.
               */}
              <a
                href={contactWhatsappHref(
                  row.phone ?? "",
                  compose(locale, row.name),
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  setOpened((current) => new Set(current).add(row.id))
                }
                className={cn(
                  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[0.74rem] font-medium transition-colors",
                  done
                    ? "text-petrol/70 hover:bg-petrol/6"
                    : "bg-brand-600 text-on-brand hover:bg-brand-700",
                )}
              >
                <WhatsAppIcon className="size-3.5" />
                {done ? ui.waOpenAgain : ui.waOpen}
              </a>
            </li>
          );
        })}
      </ol>
    </SectionCard>
  );
}
