"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Search, Users } from "lucide-react";
import { watchContacts } from "@/lib/firebase/contacts-admin";
import { countByLocale, MAX_BATCH, type ContactRecord } from "@/lib/contacts";
import { localeMeta, locales, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SelectField, type Choice } from "./controls";
import { FIELD_INPUT, FIELD_SHELL } from "./field";
import { Badge, ButtonLink, Callout, EmptyState, SectionCard } from "./ui";
import { ui } from "./copy";

/**
 * Choosing who a group offer goes to.
 *
 * The screen's one real idea is the summary strip: before pressing send a
 * broker sees the selection broken down by language, including how many
 * carry none. That is where the language decision that was deliberately not
 * forced at contact-entry time gets made — once, for the whole group, with
 * the consequence visible rather than guessed at.
 *
 * Unsubscribed contacts are not listed at all. They are filtered again on the
 * server, which is the copy that counts, but a broker should never be in a
 * position to select somebody who has asked to be left alone.
 *
 * Neither are the contacts who have no address. Since the book started
 * holding people who exist only on WhatsApp, "the list is shorter than the
 * book" needs a reason on screen - otherwise a broker looking for somebody
 * they know they added concludes the screen is broken. The line above the
 * list gives it, and names how many are missing rather than implying none
 * are.
 */

export type GroupSelection = {
  contacts: ContactRecord[];
  selectedIds: string[];
  fallbackLocale: Locale;
  /** Every language the selection will actually be written in. */
  localesInUse: Locale[];
  missingLocale: number;
};

const localeChoices: Choice[] = locales.map((code) => ({
  value: code,
  label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
}));

export function OfferGroup({
  disabled,
  onChange,
}: {
  disabled: boolean;
  onChange: (selection: GroupSelection) => void;
}) {
  const [rows, setRows] = useState<ContactRecord[] | null>(null);
  /** In the book, reachable on WhatsApp, and of no use to this screen. */
  const [phoneOnly, setPhoneOnly] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [fallback, setFallback] = useState<Locale>("en");
  const [search, setSearch] = useState("");

  useEffect(
    () =>
      watchContacts(
        (next) => {
          // Never offer somebody who has left. The server checks again.
          const here = next.filter((row) => !row.unsubscribedAt);
          // Nor anybody this screen has no way of writing to. Counted rather
          // than silently dropped, so the shorter list has a stated reason.
          setRows(here.filter((row) => row.email));
          setPhoneOnly(here.filter((row) => !row.email).length);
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
        (row.email?.includes(needle) ?? false) ||
        (row.name?.toLowerCase().includes(needle) ?? false) ||
        (row.note?.toLowerCase().includes(needle) ?? false),
    );
  }, [rows, search]);

  const chosen = useMemo(
    () => (rows ?? []).filter((row) => selected.has(row.id)),
    [rows, selected],
  );

  const tally = useMemo(() => countByLocale(chosen), [chosen]);
  const missingLocale = chosen.filter((row) => row.locale === null).length;

  const localesInUse = useMemo(() => {
    const set = new Set<Locale>();
    for (const row of chosen) set.add(row.locale ?? fallback);
    return [...set];
  }, [chosen, fallback]);

  // Reported upward on every change rather than read by the parent, so the
  // send button and the preview tabs are always looking at the same selection.
  useEffect(() => {
    onChange({
      contacts: chosen,
      selectedIds: chosen.map((row) => row.id),
      fallbackLocale: fallback,
      localesInUse,
      missingLocale,
    });
  }, [chosen, fallback, localesInUse, missingLocale, onChange]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_BATCH) next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelected((current) => {
      const next = new Set(current);
      for (const row of visible) {
        if (next.size >= MAX_BATCH) break;
        next.add(row.id);
      }
      return next;
    });
  }

  if (error) return <Callout tone="danger">{error}</Callout>;
  if (!rows) return <EmptyState text={ui.loading} />;
  if (rows.length === 0) {
    /* An empty list and a book full of WhatsApp-only contacts are two
       different situations, and telling a broker "there are no contacts"
       when there are is how a screen loses their trust. Either way the next
       step is the same page, so the link is the same. */
    return (
      <EmptyState
        text={phoneOnly > 0 ? ui.groupEmailOnly : ui.contactsEmpty}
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

  const atLimit = selected.size >= MAX_BATCH;

  return (
    <SectionCard title={ui.groupPick} icon={<Users className="size-4" />}>
      <label className={cn(FIELD_SHELL, "border-rule")}>
        <Search className="size-3.5 shrink-0 text-petrol/45" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={ui.colEmail}
          disabled={disabled}
          className={FIELD_INPUT}
        />
      </label>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.75rem]">
        <button
          type="button"
          onClick={selectAllVisible}
          disabled={disabled || atLimit}
          className="text-brand-600 underline-offset-2 hover:underline disabled:opacity-45"
        >
          {ui.groupSelectAll}
        </button>
        <button
          type="button"
          onClick={() => setSelected(new Set())}
          disabled={disabled || selected.size === 0}
          className="text-petrol/60 underline-offset-2 hover:underline disabled:opacity-45"
        >
          {ui.groupClear}
        </button>
        <span className="ml-auto text-petrol/55 tabular-nums">
          {ui.groupSelected}: {selected.size} / {MAX_BATCH}
        </span>
      </div>

      {/* Why the list is shorter than the book. Only when it actually is. */}
      {phoneOnly > 0 && (
        <p className="mt-2 text-[0.72rem] text-petrol/55">
          {ui.groupEmailOnly}{" "}
          <span className="tabular-nums">
            {phoneOnly} {ui.groupPhoneOnlyHidden}
          </span>
          .
        </p>
      )}

      <div className="mt-2 max-h-72 overflow-y-auto rounded-md border border-rule">
        {visible.map((row) => {
          const on = selected.has(row.id);
          return (
            <label
              key={row.id}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 border-b border-rule/60 px-3 py-2 last:border-0 transition-colors",
                on ? "bg-brand-600/6" : "hover:bg-petrol/3",
                !on && atLimit && "opacity-45",
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => toggle(row.id)}
                disabled={disabled || (!on && atLimit)}
                className="size-3.5 shrink-0 accent-brand-600"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8rem] text-petrol">
                  {row.name ? `${row.name} · ` : ""}
                  {row.email}
                </span>
                {row.note && (
                  <span className="block truncate text-[0.7rem] text-petrol/50">
                    {row.note}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-[0.72rem] tabular-nums">
                {row.locale ? (
                  <span className="text-petrol/55">{localeMeta[row.locale].label}</span>
                ) : (
                  <AlertTriangle className="size-3.5 text-amber-700" />
                )}
              </span>
            </label>
          );
        })}
      </div>

      {atLimit && (
        <p className="mt-2 text-[0.72rem] text-petrol/55">{ui.groupLimit}</p>
      )}

      {chosen.length > 0 && (
        <div className="mt-4 rounded-md border border-rule bg-surface-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            {tally.map(({ locale, count }) => (
              <Badge
                key={locale ?? "none"}
                tone={locale === null ? "amber" : "neutral"}
              >
                {locale ? localeMeta[locale].label : ui.groupNoLocale} {count}
              </Badge>
            ))}
          </div>

          {/*
           * The one question the contact form deliberately does not ask.
           *
           * Leaving a language blank when a contact is added is not friction
           * avoided and a decision skipped - it is a decision deferred to
           * here, where it is asked once for the whole group and where the
           * consequence is on screen. A silent fallback would mean a broker
           * never learning that six Turkish investors were written to in
           * English.
           */}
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
        </div>
      )}
    </SectionCard>
  );
}
