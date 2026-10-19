"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ClipboardPaste,
  Crown,
  ListPlus,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  UserX,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import {
  addContact,
  addContacts,
  deleteContact,
  unsubscribeContact,
  updateContact,
  watchContacts,
} from "@/lib/firebase/contacts-admin";
import {
  CONTACT_SOURCES,
  contactKeys,
  contactWhatsappHref,
  hasIdentity,
  isEmailish,
  isPhoneish,
  normalizeEmail,
  normalizePhone,
  parseContactList,
  type ContactRecord,
  type ContactSource,
} from "@/lib/contacts";
import { formatE164, splitE164 } from "@/lib/phone";
import { localeMeta, locales, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Field, FIELD_INPUT, FIELD_SHELL } from "./field";
import { SelectField, type Choice } from "./controls";
import { PhoneField } from "./phone-field";
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  IconButton,
  IconNavLink,
  SectionCard,
  Table,
  TableFrame,
  Td,
  Th,
  ROW,
} from "./ui";
import { contactSourceLabel, formatWhen, ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * The contact book.
 *
 * Two ways in, because brokers arrive with two different things in hand: one
 * person they have just finished talking to, or a column of addresses already
 * sitting in a note or a spreadsheet. Neither is made to go through the
 * other's shape.
 *
 * **A contact is an address or a number, and either one is enough.** This
 * used to require an address, which quietly meant the book could not hold the
 * people the agency actually talks to: WhatsApp is the primary channel, and
 * somebody who writes from it has given a number and nothing else. Requiring
 * the address did not produce addresses, it produced a book that was missing
 * most of the pipeline.
 *
 * The language column is allowed to be empty and is *shown* as empty rather
 * than filled in with a guess. A silent default would mean a broker never
 * learning that six Turkish investors had been written to in English; the
 * send screen asks once, for the whole group, at the moment it matters.
 */

const ANY = "all";

const localeChoices: Choice[] = locales.map((code) => ({
  value: code,
  label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
}));

const sourceChoices: Choice[] = CONTACT_SOURCES.map((source) => ({
  value: source,
  label: contactSourceLabel(source),
}));

/**
 * Not a property of the contact but a question about what can be done with
 * them: "who can I email this to" and "who can I WhatsApp" are the two ways a
 * broker slices this list once the book holds both kinds.
 */
const reachChoices: Choice[] = [
  { value: ANY, label: ui.filterAll },
  { value: "email", label: ui.filterReachEmail },
  { value: "phone", label: ui.filterReachPhone },
];

export function ContactsTable() {
  const { user } = useAuth();

  const [rows, setRows] = useState<ContactRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "one" | "paste">("none");
  const [editing, setEditing] = useState<ContactRecord | null>(null);

  const [localeFilter, setLocaleFilter] = useState(ANY);
  const [sourceFilter, setSourceFilter] = useState(ANY);
  /** Which channel a contact can actually be reached on. See `reachChoices`. */
  const [reachFilter, setReachFilter] = useState(ANY);
  const [showUnsubscribed, setShowUnsubscribed] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(
    () =>
      watchContacts(
        (next) => {
          setRows(next);
          setError(null);
        },
        () => setError(ui.contactLoadError),
      ),
    [],
  );

  /*
   * Both identities, prefixed, in one set.
   *
   * A contact occupies up to two: adding somebody by address when their
   * number is already in the book is the same duplicate as the other way
   * round, and a set keyed on one field alone would let it through.
   */
  const existing = useMemo(
    () => new Set((rows ?? []).flatMap((row) => contactKeys(row))),
    [rows],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const digits = /^[\d\s+().-]+$/.test(needle)
      ? needle.replace(/\D/g, "")
      : "";
    return (rows ?? []).filter((row) => {
      if (!showUnsubscribed && row.unsubscribedAt) return false;
      if (localeFilter !== ANY) {
        if (localeFilter === "none" ? row.locale !== null : row.locale !== localeFilter) {
          return false;
        }
      }
      if (sourceFilter !== ANY && row.source !== sourceFilter) return false;
      if (reachFilter === "email" && !row.email) return false;
      if (reachFilter === "phone" && !row.phone) return false;
      if (
        needle &&
        !row.name?.toLowerCase().includes(needle) &&
        !row.email?.toLowerCase().includes(needle) &&
        !row.note?.toLowerCase().includes(needle) &&
        !(digits && row.phone?.includes(digits))
      ) return false;
      return true;
    });
  }, [rows, localeFilter, sourceFilter, reachFilter, showUnsubscribed, search]);

  const activeFilters = [
    localeFilter !== ANY,
    sourceFilter !== ANY,
    reachFilter !== ANY,
    showUnsubscribed,
  ].filter(Boolean).length;

  if (error) return <Callout tone="danger">{error}</Callout>;
  if (!rows) return <EmptyState text={ui.loading} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={panel === "one" ? "primary" : "secondary"}
          onClick={() => setPanel(panel === "one" ? "none" : "one")}
          icon={<UserPlus className="size-3.5" />}
        >
          {ui.contactAddOne}
        </Button>
        <Button
          variant={panel === "paste" ? "primary" : "secondary"}
          onClick={() => setPanel(panel === "paste" ? "none" : "paste")}
          icon={<ClipboardPaste className="size-3.5" />}
        >
          {ui.contactPasteMany}
        </Button>

        <span className="ml-auto text-[0.78rem] text-petrol/70 tabular-nums">
          {ui.contactVisibleCount
            .replace("{visible}", String(visible.length))
            .replace("{total}", String(rows.length))}
        </span>
      </div>

      {panel === "one" && user && (
        <ContactEditor
          existing={existing}
          uid={user.uid}
          onDone={() => setPanel("none")}
        />
      )}
      {panel === "paste" && user && (
        <PasteMany
          existing={existing}
          uid={user.uid}
          onDone={() => setPanel("none")}
        />
      )}
      {editing && user && (
        <ContactEditor
          // Remounted per contact, so the fields reset rather than carrying
          // the previous row's values into the next one.
          key={editing.id}
          existing={existing}
          uid={user.uid}
          contact={editing}
          onDone={() => setEditing(null)}
        />
      )}

      <label className={cn(FIELD_SHELL, "max-w-xl border-rule")}>
        <Search className="size-4 shrink-0 text-petrol/70" />
        <span className="sr-only">{ui.contactSearch}</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={ui.contactSearch}
          className={FIELD_INPUT}
        />
      </label>

      <details className="rounded-lg border border-rule bg-surface px-3 py-2.5">
        <summary className="cursor-pointer text-[0.8rem] font-medium text-petrol">
          {ui.contactFilters}
          {activeFilters > 0 && ` (${activeFilters})`}
        </summary>
        <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-rule pt-3">
          <SelectField
            label={ui.filterLocale}
            value={localeFilter}
            choices={[
              { value: ANY, label: ui.filterAll },
              ...localeChoices,
              { value: "none", label: ui.groupNoLocale },
            ]}
            onChange={setLocaleFilter}
            className="w-44"
          />
          <SelectField
            label={ui.filterSource}
            value={sourceFilter}
            choices={[{ value: ANY, label: ui.filterAll }, ...sourceChoices]}
            onChange={setSourceFilter}
            className="w-44"
          />
          <SelectField
            label={ui.filterReach}
            value={reachFilter}
            choices={reachChoices}
            onChange={setReachFilter}
            className="w-44"
          />
          <label className="flex h-9 items-center gap-2 text-[0.78rem] text-petrol/70">
            <input
              type="checkbox"
              checked={showUnsubscribed}
              onChange={(event) => setShowUnsubscribed(event.target.checked)}
              className="size-3.5 accent-brand-600"
            />
            {ui.filterShowUnsub}
          </label>
        </div>
      </details>

      {visible.length === 0 ? (
        <EmptyState
          text={rows.length === 0 ? ui.contactsEmpty : ui.contactsEmptyFiltered}
        />
      ) : (
        <TableFrame>
          <Table>
            <thead>
              <tr>
                <Th>{ui.colContact}</Th>
                <Th>{ui.colLanguage}</Th>
                <Th>{ui.colSource}</Th>
                <Th>{ui.colLastSent}</Th>
                <Th>{ui.colActions}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className={cn(ROW, row.unsubscribedAt && "opacity-55")}>
                  <Td>
                    {/* The client page, where everything for this person lives (2026-10-19). */}
                    <Link href={`/admin/contacts/${row.id}`} className="block font-medium text-petrol hover:text-brand-700 hover:underline">
                      {row.name ?? ui.contactNameMissing}
                    </Link>
                    {/* Show the person first, then the ways to reach them. A
                        first column made of a bare address hid the identity. */}
                    {row.email && (
                      <span className="mt-0.5 block text-[0.78rem] break-all text-petrol/80">
                        {row.email}
                      </span>
                    )}
                    {row.phone && !row.unsubscribedAt && (
                      <a
                        href={contactWhatsappHref(row.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={ui.contactWhatsapp}
                        className="mt-0.5 inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-brand-700 tabular-nums hover:underline"
                      >
                        <WhatsAppIcon className="size-3.5" />
                        {formatE164(row.phone)}
                      </a>
                    )}
                    {row.phone && row.unsubscribedAt && (
                      <span className="mt-0.5 block text-[0.78rem] text-petrol/70">
                        {formatE164(row.phone)}
                      </span>
                    )}
                    {row.phone && !splitE164(row.phone).matched && (
                      <span className="mt-0.5 block text-[0.72rem] text-amber-700">
                        {ui.contactPhoneCheck}
                      </span>
                    )}
                    {row.unsubscribedAt && (
                      <Badge tone="danger" className="mt-1">
                        {ui.contactUnsubbed}
                      </Badge>
                    )}
                    {row.note && (
                      <span className="mt-1 block max-w-xs truncate text-[0.72rem] text-petrol/70" title={row.note}>
                        {row.note}
                      </span>
                    )}
                  </Td>
                  <Td>
                    {row.locale ? (
                      localeMeta[row.locale].label
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[0.75rem] text-amber-700">
                        <AlertTriangle className="size-3.5" />
                        {ui.contactNoLanguage}
                      </span>
                    )}
                  </Td>
                  <Td>{contactSourceLabel(row.source)}</Td>
                  <Td>{row.lastSentAt ? formatWhen(new Date(row.lastSentAt)) : ui.contactNoBatchEmail}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      {/* Straight into a personal selection for this person.
                          Hidden for someone who asked to be left alone. */}
                      {!row.unsubscribedAt && (
                        <IconNavLink
                          label={ui.contactSelection}
                          icon={<ListPlus className="size-3.5" />}
                          href={`/admin/selections/new?contact=${row.id}`}
                        />
                      )}
                      {/* A VIP member link for this person, name and language
                          filled in (2026-09-27). */}
                      {!row.unsubscribedAt && (
                        <IconNavLink
                          label={ui.contactVip}
                          icon={<Crown className="size-3.5" />}
                          href={`/admin/vip?contact=${row.id}`}
                        />
                      )}
                      <Button
                        size="sm"
                        icon={<Pencil className="size-3.5" />}
                        onClick={() => setEditing(row)}
                      >
                        {ui.contactEdit}
                      </Button>
                      {!row.unsubscribedAt && (
                        <IconButton
                          label={ui.contactUnsub}
                          icon={<UserX className="size-3.5" />}
                          onClick={() => {
                            if (confirm(ui.contactUnsubConfirm)) {
                              void unsubscribeContact(row.id);
                            }
                          }}
                        />
                      )}
                      <IconButton
                        label={ui.contactDelete}
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() => {
                          if (confirm(ui.contactDeleteConfirm)) {
                            void deleteContact(row.id);
                          }
                        }}
                      />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}

/* --------------------------- add one or edit one -------------------------- */

/**
 * One contact's fields, for a create and for an edit alike.
 *
 * The same form both ways. An existing email stays read-only: an unsubscribe
 * token signs the *document id*, not the address, so changing the address
 * would re-point a live link in somebody's inbox at a different person.
 * Brokers can correct a mistyped phone number; the resulting WhatsApp link
 * then points to the corrected number.
 *
 * An identity that is *empty* stays editable, and that is not an exception to
 * the rule but the other half of it. A contact entered from a WhatsApp thread
 * has only a number; the day that person gives an address, a locked field
 * would force a second document for the same human. The security rules draw
 * the same line for email, while allowing a validated phone correction.
 */
function ContactEditor({
  existing,
  uid,
  contact,
  onDone,
}: {
  existing: ReadonlySet<string>;
  uid: string;
  /** Present when editing. Absent when adding. */
  contact?: ContactRecord;
  onDone: () => void;
}) {
  const editing = contact !== undefined;
  /** Set on the stored document, so it cannot be re-pointed. */
  const emailLocked = Boolean(contact?.email);

  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [name, setName] = useState(contact?.name ?? "");
  const [locale, setLocale] = useState<string>(contact?.locale ?? "");
  const [source, setSource] = useState<ContactSource>(
    contact?.source ?? "manual",
  );
  const [note, setNote] = useState(contact?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /*
   * Each field is judged on its own, and the form on both together.
   *
   * A blank address is not an error now - it is the normal state of a contact
   * who came from WhatsApp - but a *typed* address that is not an address
   * still is, and the same for the number. What the form refuses is having
   * neither, which is the one thing the book cannot store.
   */
  const cleanEmail = normalizeEmail(email);
  // `PhoneField` hands up a complete number or an empty string, never half of
  // one - so there is no short-number state left for this to judge.
  const cleanPhone = normalizePhone(phone);
  const emailOk = cleanEmail.length === 0 || isEmailish(cleanEmail);
  const phoneOk = cleanPhone.length === 0 || isPhoneish(cleanPhone);

  const identity = {
    email: emailOk && cleanEmail ? cleanEmail : null,
    phone: phoneOk && cleanPhone ? cleanPhone : null,
  };
  const phoneChanged = cleanPhone !== (contact?.phone ?? "");

  /*
   * Only the identities this save would actually write are checked. An
   * unchanged phone already belongs to this contact and would match itself.
   */
  const duplicates = contactKeys({
    email: emailLocked ? null : identity.email,
    phone: phoneChanged ? identity.phone : null,
  }).filter((key) => existing.has(key));

  const emailDuplicate = duplicates.some((key) => key.startsWith("e:"));
  const phoneDuplicate = duplicates.some((key) => key.startsWith("p:"));

  const valid =
    emailOk && phoneOk && hasIdentity(identity) &&
    (!contact?.phone || Boolean(identity.phone)) && duplicates.length === 0;

  async function save() {
    if (!valid) return;
    setBusy(true);
    setProblem(null);

    const fields = {
      name: name.trim() || null,
      locale: (locale || null) as Locale | null,
      source,
      note: note.trim() || null,
    };

    try {
      if (editing) {
        await updateContact(contact.id, {
          ...fields,
          // Email can only fill a gap; phone can also correct a typo. Omit
          // unchanged values so the patch expresses the broker's edit.
          ...(emailLocked ? {} : { email: identity.email }),
          ...(phoneChanged ? { phone: identity.phone } : {}),
        });
      } else {
        await addContact({ ...identity, ...fields }, uid);
      }
      onDone();
    } catch {
      setProblem(ui.contactSaveFailed);
      setBusy(false);
    }
  }

  return (
    <SectionCard
      title={editing ? ui.contactEdit : ui.contactAddOne}
      icon={
        editing ? <Pencil className="size-4" /> : <UserPlus className="size-4" />
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={ui.contactEmail}
          hint={emailLocked ? ui.contactEmailLocked : ui.contactIdentityHint}
          type="email"
          inputMode="email"
          value={email}
          onChange={setEmail}
          disabled={busy || emailLocked}
          invalid={cleanEmail.length > 0 && (!emailOk || emailDuplicate)}
        />
        <PhoneField
          label={ui.contactPhone}
          hint={ui.contactPhoneHint}
          value={phone}
          onChange={setPhone}
          disabled={busy}
          invalid={phoneDuplicate}
        />
        <Field
          label={ui.contactName}
          hint={ui.contactNameHint}
          value={name}
          onChange={setName}
          disabled={busy}
        />
        <SelectField
          label={ui.contactLocale}
          hint={ui.contactLocaleHint}
          value={locale}
          choices={[{ value: "", label: ui.contactLocaleNone }, ...localeChoices]}
          onChange={setLocale}
          disabled={busy}
        />
        <SelectField
          label={ui.contactSource}
          hint={ui.contactSourceHint}
          value={source}
          choices={sourceChoices}
          onChange={(value) => setSource(value as ContactSource)}
          disabled={busy}
        />
        <Field
          label={ui.contactNote}
          hint={ui.contactNoteHint}
          value={note}
          onChange={setNote}
          disabled={busy}
          className="sm:col-span-2"
        />
      </div>

      {emailDuplicate && <Callout tone="danger">{ui.contactExists}</Callout>}
      {phoneDuplicate && (
        <Callout tone="danger">{ui.contactPhoneExists}</Callout>
      )}
      {contact?.phone && !identity.phone && (
        <Callout tone="danger">{ui.contactPhoneRequiredOnEdit}</Callout>
      )}
      {cleanPhone.length > 0 && !phoneOk && (
        <Callout tone="danger">{ui.contactBadPhone}</Callout>
      )}
      {cleanEmail.length > 0 && !emailOk && (
        <Callout tone="danger">{ui.contactBadEmail}</Callout>
      )}
      {problem && <Callout tone="danger">{problem}</Callout>}

      <div className="mt-4 flex gap-2">
        <Button onClick={() => void save()} disabled={!valid || busy}>
          {busy ? ui.saving : ui.contactSave}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={busy}>
          {ui.cancel}
        </Button>
      </div>
    </SectionCard>
  );
}

/* ------------------------------ paste many -------------------------------- */

function PasteMany({
  existing,
  uid,
  onDone,
}: {
  existing: ReadonlySet<string>;
  uid: string;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<ContactSource>("import");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /*
   * Parsed as the broker types rather than behind a "check" button.
   *
   * The counts under the box are the whole feedback loop: paste, see that
   * three lines are duplicates and one is a typo, fix the typo, press add.
   * A separate validation step would put a click between the mistake and
   * seeing it.
   */
  const parsed = useMemo(
    () => parseContactList(text, source, existing),
    [text, source, existing],
  );

  const ready = parsed.filter((line) => line.ok);
  const invalid = parsed.filter((line) => !line.ok && line.reason === "invalid");
  const duplicate = parsed.filter((line) => !line.ok && line.reason === "duplicate");

  async function save() {
    if (ready.length === 0) return;
    setBusy(true);
    setProblem(null);
    try {
      await addContacts(
        ready.map((line) => (line.ok ? line.contact : null)).filter((c) => c !== null),
        uid,
      );
      onDone();
    } catch {
      setProblem(ui.contactSaveFailed);
      setBusy(false);
    }
  }

  return (
    <SectionCard
      title={ui.contactPasteMany}
      icon={<ClipboardPaste className="size-4" />}
      hint={ui.contactPasteManyLead}
    >
      {/* The format, as an example rather than a specification. A broker
          reads three sample lines faster than a sentence describing them,
          and the parser accepts any order anyway. */}
      <p className="mb-2 text-[0.74rem] leading-relaxed text-petrol/70">
        {ui.pasteHint}
      </p>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={8}
        disabled={busy}
        placeholder={ui.pastePlaceholder}
        spellCheck={false}
        className="w-full resize-y rounded-md border border-rule bg-surface px-2.5 py-2 font-mono text-[0.78rem] leading-relaxed text-petrol outline-none transition-colors placeholder:text-petrol/70 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:opacity-55"
      />

      <div className="mt-3 max-w-xs">
        <SelectField
          label={ui.pasteSource}
          hint={ui.contactSourceHint}
          value={source}
          choices={sourceChoices}
          onChange={(value) => setSource(value as ContactSource)}
          disabled={busy}
        />
      </div>

      {parsed.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-[0.78rem]">
          <Badge tone="positive">
            {ui.pasteReady}: {ready.length}
          </Badge>
          {duplicate.length > 0 && (
            <Badge tone="neutral">
              {ui.pasteDuplicate}: {duplicate.length}
            </Badge>
          )}
          {invalid.length > 0 && (
            <Badge tone="danger">
              {ui.pasteInvalid}: {invalid.length}
            </Badge>
          )}
        </div>
      )}

      {invalid.length > 0 && (
        <ul className="mt-2 space-y-0.5 font-mono text-[0.72rem] text-danger">
          {invalid.slice(0, 5).map((line, index) => (
            <li key={index}>{!line.ok && line.line}</li>
          ))}
        </ul>
      )}

      {problem && <Callout tone="danger">{problem}</Callout>}

      <div className="mt-4">
        <Button onClick={() => void save()} disabled={ready.length === 0 || busy}>
          {busy ? ui.saving : `${ui.pasteAdd} (${ready.length})`}
        </Button>
      </div>
    </SectionCard>
  );
}
