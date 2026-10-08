"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ban, Check, CopyPlus, ExternalLink, Flame, Link2, Pencil, Search } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import type { Project } from "@/lib/data";
import { watchContacts } from "@/lib/firebase/contacts-admin";
import { revokeSelection, watchSelections } from "@/lib/firebase/selections-admin";
import { contactWhatsappHref, type ContactRecord } from "@/lib/contacts";
import { localeMeta, localeUrl } from "@/lib/i18n";
import { composeWhatsappSelection } from "@/lib/selection-whatsapp";
import { HOT_VIEW_COUNT, resolveItems, type SelectionDoc } from "@/lib/selections";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { FIELD_INPUT, FIELD_SHELL } from "./field";
import {
  Badge,
  ButtonLink,
  Callout,
  EmptyState,
  IconButton,
  IconLink,
  IconNavLink,
  ROW,
  Table,
  TableFrame,
  Td,
  Th,
} from "./ui";
import { formatAgo, formatWhen, ui } from "./copy";

/**
 * Every selection sent, and whether the client has looked.
 *
 * The status column is the reason the screen exists. "Opened 4 minutes ago"
 * is the moment to call; "not opened" three days on is the moment to send a
 * nudge. It is live, and the relative time re-reads the clock every minute,
 * so a broker who leaves this open sees an open arrive rather than having to
 * reload for it.
 *
 * "Price changed" compares the price frozen into the selection with the live
 * one. The client already sees the new price - the page is live - so this is
 * not a warning that something is wrong on their side, it is the broker
 * learning that what they said in the chat may no longer match.
 */

/** Firestore's missing-index error carries the console link that fixes it. */
const INDEX_LINK = /https:\/\/console\.firebase\.google\.com\S+/;

export function SelectionsList({
  projects,
  contactId,
}: {
  /** The published portfolio, read fresh on the server. */
  projects: Project[];
  /** When set, only this contact's selections. */
  contactId: string | null;
}) {
  const [rows, setRows] = useState<SelectionDoc[] | null>(null);
  const [error, setError] = useState<{ message: string; indexUrl: string | null } | null>(null);
  const [contacts, setContacts] = useState<Map<string, ContactRecord>>(new Map());
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(
    () =>
      watchSelections(
        (next) => {
          setRows(next);
          setError(null);
        },
        (failure) =>
          setError({
            message: ui.selLoadError,
            indexUrl: failure.message.match(INDEX_LINK)?.[0] ?? null,
          }),
        { contactId },
      ),
    [contactId],
  );

  // Only for the phone behind the WhatsApp button and a name when the
  // selection was sent without one. A failure costs those two, nothing else.
  useEffect(
    () =>
      watchContacts(
        (next) => setContacts(new Map(next.map((row) => [row.id, row]))),
        () => {},
      ),
    [],
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows ?? [];
    return (rows ?? []).filter((row) => {
      const contact = row.contactId ? contacts.get(row.contactId) : undefined;
      return (
        row.recipientName.toLowerCase().includes(needle) ||
        (contact?.name?.toLowerCase().includes(needle) ?? false) ||
        row.items.some((item) =>
          item.snapshot.projectName.toLowerCase().includes(needle),
        )
      );
    });
  }, [rows, search, contacts]);

  if (error) {
    return (
      <Callout tone="danger">
        {error.message}{" "}
        {error.indexUrl && (
          <a
            href={error.indexUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline"
          >
            {ui.selCreateIndex}
          </a>
        )}
      </Callout>
    );
  }
  if (!rows) return <EmptyState text={ui.loading} />;

  return (
    <div className="flex flex-col gap-3">
      {contactId && (
        <Callout>
          {ui.selFilteredByContact}{" "}
          <Link href="/admin/selections" className="font-medium underline">
            {ui.selShowAll}
          </Link>
        </Callout>
      )}

      {rows.length === 0 ? (
        <EmptyState
          text={ui.selEmpty}
          action={
            <ButtonLink href="/admin/selections/new" variant="primary">
              {ui.selectionNew}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <label className={cn(FIELD_SHELL, "max-w-sm border-rule")}>
            <Search className="size-3.5 shrink-0 text-petrol/70" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={ui.selSearch}
              className={FIELD_INPUT}
            />
          </label>

          {visible.length === 0 ? (
            <EmptyState text={ui.selNoMatch} />
          ) : (
            <TableFrame>
              <Table>
                <thead>
                  <tr>
                    <Th>{ui.colDate}</Th>
                    <Th>{ui.selColRecipient}</Th>
                    <Th>{ui.selColApartments}</Th>
                    <Th>{ui.selColStatus}</Th>
                    <Th className="text-right">{ui.colActions}</Th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <SelectionRow
                      key={row.id}
                      row={row}
                      projects={projects}
                      contact={row.contactId ? (contacts.get(row.contactId) ?? null) : null}
                      now={now}
                      copied={copied === row.id}
                      onCopied={() => setCopied(row.id)}
                    />
                  ))}
                </tbody>
              </Table>
            </TableFrame>
          )}
        </>
      )}
    </div>
  );
}

function SelectionRow({
  row,
  projects,
  contact,
  now,
  copied,
  onCopied,
}: {
  row: SelectionDoc;
  projects: Project[];
  contact: ContactRecord | null;
  now: number;
  copied: boolean;
  onCopied: () => void;
}) {
  const link = localeUrl(site.url, row.locale, `s/${row.id}`);
  const resolved = resolveItems(row, projects);
  const priceChanged = resolved.some(
    (entry) =>
      entry.state === "available" &&
      entry.plan.priceFromUsd !== entry.item.snapshot.priceFromUsd,
  );

  const name = row.recipientName || contact?.name || ui.selNoRecipient;
  const revoked = Boolean(row.revokedAt);

  // The same message the builder wrote, rebuilt from the frozen names, for
  // the broker who wants to send the link again in a new chat.
  const message = composeWhatsappSelection({
    locale: row.locale,
    recipientName: row.recipientName,
    intro: row.intro,
    apartments: row.items.map((item) => ({
      project: item.snapshot.projectName,
      apartment: item.snapshot.planName,
    })),
    link,
  });

  return (
    <tr className={ROW}>
      <Td className="whitespace-nowrap tabular-nums">
        {formatWhen(row.createdAt ? new Date(row.createdAt) : null)}
        {/* Said on the row, because the page the client opens is no longer
            the one the chat message described. */}
        {row.editedAt && (
          <span
            className="mt-0.5 block text-[0.72rem] text-petrol/70"
            title={formatWhen(new Date(row.editedAt))}
          >
            {ui.selEdited}
          </span>
        )}
      </Td>

      <Td>
        {row.contactId ? (
          // One contact's history, through the index declared for exactly this.
          <Link
            href={`/admin/selections?contact=${row.contactId}`}
            className="font-medium text-petrol hover:text-brand-700"
          >
            {name}
          </Link>
        ) : (
          <span className="text-petrol">{name}</span>
        )}
        <span className="mt-0.5 block text-[0.72rem] text-petrol/70">
          {localeMeta[row.locale].label}
        </span>
      </Td>

      <Td>
        <ul className="flex flex-col gap-0.5">
          {resolved.map((entry) => (
            <li
              key={`${entry.item.projectSlug}/${entry.item.planId}`}
              className="flex flex-wrap items-center gap-1.5 text-[0.78rem] text-petrol/90"
            >
              <span>
                {entry.item.snapshot.projectName}
                <span className="text-petrol/70"> · {entry.item.snapshot.planName}</span>
              </span>
              {entry.state === "soldOut" && <Badge>{ui.planSoldOut}</Badge>}
              {entry.state === "unavailable" && <Badge>{ui.planUnavailable}</Badge>}
              {entry.state === "gone" && <Badge>{ui.selGone}</Badge>}
            </li>
          ))}
        </ul>
        {priceChanged && (
          // A sentence now, not a word, so it may wrap: the badge's own
          // no-wrap would push the apartments column wider than the table.
          <Badge
            tone="amber"
            className="mt-1.5 whitespace-normal"
            title={ui.selPriceChangedTitle}
          >
            {ui.selPriceChanged}
          </Badge>
        )}
      </Td>

      <Td>
        {revoked ? (
          <Badge dot>{ui.selRevoked}</Badge>
        ) : row.lastViewedAt ? (
          <span className="flex flex-col gap-0.5">
            <Badge
              tone="positive"
              dot
              title={row.firstViewedAt ? formatWhen(new Date(row.firstViewedAt)) : undefined}
            >
              {ui.selOpened} {formatAgo(new Date(row.lastViewedAt), now)}
            </Badge>
            {/*
             * The count line itself turns, rather than a badge being added:
             * the row already carries a green "opened" and possibly an amber
             * price change, and a third coloured pill would make three things
             * shout at once. Terracotta because it is the brand's "act now".
             */}
            {row.viewCount >= HOT_VIEW_COUNT ? (
              <span
                title={ui.selHotTitle}
                className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-brand-700 tabular-nums"
              >
                <Flame className="size-3 shrink-0" />
                {ui.selHot(row.viewCount)}
              </span>
            ) : (
              <span className="text-[0.72rem] text-petrol/70 tabular-nums">
                {ui.selTimes(row.viewCount)}
              </span>
            )}
          </span>
        ) : (
          <Badge dot>{ui.selNotOpened}</Badge>
        )}
      </Td>

      <Td>
        <div className="flex items-center justify-end gap-1">
          <IconButton
            label={copied ? ui.selCopied : ui.selCopyLink}
            icon={copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
            onClick={() => {
              void navigator.clipboard?.writeText(link).then(onCopied).catch(() => {});
            }}
          />
          {!revoked && contact?.phone && (
            <IconLink
              label={ui.selOpenWhatsapp}
              icon={<WhatsAppIcon className="size-3.5" />}
              href={contactWhatsappHref(contact.phone, message)}
              target="_blank"
              rel="noopener noreferrer"
            />
          )}
          <IconLink
            label={`${ui.selPreview} - ${ui.selPreviewHint}`}
            icon={<ExternalLink className="size-3.5" />}
            href={`/${row.locale}/s/${row.id}?preview`}
            target="_blank"
            rel="noopener noreferrer"
          />
          {!revoked && (
            <IconNavLink
              label={ui.selEdit}
              icon={<Pencil className="size-3.5" />}
              href={`/admin/selections/${row.id}`}
            />
          )}
          <IconNavLink
            label={ui.selDuplicate}
            icon={<CopyPlus className="size-3.5" />}
            href={`/admin/selections/new?from=${row.id}`}
          />
          {!revoked && (
            <IconButton
              label={ui.selRevoke}
              variant="danger"
              icon={<Ban className="size-3.5" />}
              onClick={() => {
                if (confirm(ui.selRevokeConfirm)) void revokeSelection(row.id);
              }}
            />
          )}
        </div>
      </Td>
    </tr>
  );
}
