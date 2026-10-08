"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Languages,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  User,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import type { Project, UnitPlan } from "@/lib/data";
import {
  addContact,
  updateContact,
  watchContacts,
} from "@/lib/firebase/contacts-admin";
import {
  createSelection,
  readSelectionAdmin,
  revokeSelection,
  updateSelection,
} from "@/lib/firebase/selections-admin";
import {
  contactWhatsappHref,
  isPhoneish,
  normalizePhone,
  type ContactRecord,
} from "@/lib/contacts";
import {
  locales,
  localeMeta,
  localeUrl,
  pick,
  sourceLocale,
  type Locale,
  type Localized,
} from "@/lib/i18n";
import { WHATSAPP_LIMIT } from "@/lib/offer-whatsapp";
import { composeWhatsappSelection } from "@/lib/selection-whatsapp";
import {
  MAX_SELECTION_ITEMS,
  SELECTION_LIMITS,
  type SelectionDoc,
  type SelectionItem,
  type SelectionSnapshot,
} from "@/lib/selections";
import { site } from "@/lib/site";
import { cn, formatAmount } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { SelectField, type Choice } from "./controls";
import { Field, FieldHint, FieldLabel, FIELD_INPUT, FIELD_SHELL } from "./field";
import { PhoneField } from "./phone-field";
import { useTranslate } from "./use-translate";
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  EmptyState,
  IconButton,
  SectionCard,
  Step,
} from "./ui";
import { formatWhen, ui } from "./copy";

/**
 * Building a personal selection: who, which language, which apartments, what
 * to say about them - then one write, one link and one prefilled chat.
 *
 * What the form will not let through, and why each is here rather than left
 * to the rules:
 *
 *  - **A sold apartment.** Offering it is the one mistake a client would
 *    notice before the broker does. It is shown, disabled, so the broker can
 *    see why the layout they remembered is not there.
 *  - **An apartment without an id.** It could only be pointed at by position,
 *    which is exactly what ids replaced. The row says how to give it one.
 *  - **A language chosen for the broker.** A contact without one is asked,
 *    and saving the answer onto the contact is a visible, ticked box - the
 *    contact book's rule is that a language is never filled in silently.
 *
 * The phone number never goes into the selection. The page is readable by
 * anyone holding the link, so the number stays in the contact book, and the
 * chat is opened from here with it.
 *
 * With `editId` the same form edits a selection already created. The
 * language and the contact are shown but fixed (see the edit rule in
 * `firestore.rules`), an apartment that has since sold or left the portfolio
 * stays in the list until the broker removes it, and every apartment already
 * there keeps the snapshot it was sent with.
 */

type Picked = {
  projectSlug: string;
  planId: string;
  note: string;
  /**
   * The snapshot this apartment was sent with, when it was already in the
   * selection being edited. Absent for one added now, which takes a fresh
   * snapshot on save - see `SelectionSnapshot` for why the two differ.
   */
  snapshot?: SelectionSnapshot;
};

type Phase =
  | { at: "idle" }
  | { at: "busy" }
  | { at: "error"; message: string }
  | {
      at: "created";
      /** An edit saved, rather than a new link made. */
      saved: boolean;
      id: string;
      locale: Locale;
      link: string;
      message: string;
      phone: string | null;
      contactNote: string | null;
    };

/** Where an edit stands before the form can be shown. */
type LoadState = "pending" | "ready" | "missing" | "revoked";

const keyOf = (item: { projectSlug: string; planId: string }) =>
  `${item.projectSlug}/${item.planId}`;

const localeChoices: Choice[] = [
  { value: "", label: ui.selLanguagePick },
  ...locales.map((code) => ({
    value: code,
    label: `${localeMeta[code].endonym} (${localeMeta[code].label})`,
  })),
];

/**
 * Same length as a real id, so the preview's character count is honest.
 */
const PLACEHOLDER_ID = "············";

/**
 * Render the share card once, before anyone pastes the link.
 *
 * The card cannot be prerendered - the selection did not exist at build
 * time - and WhatsApp gives a preview a few seconds. So the panel asks for
 * it first: fetch the page, find the exact card URL it advertises (the path
 * carries a content hash), and fetch that. Same origin either way, and a
 * failure here costs only the head start.
 */
async function warmShareCard(locale: Locale, id: string) {
  try {
    const html = await (await fetch(`/${locale}/s/${id}?preview`)).text();
    const match = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/);
    if (!match) return;
    const url = new URL(match[1].replaceAll("&amp;", "&"));
    await fetch(`${url.pathname}${url.search}`);
  } catch {}
}

const TEXTAREA =
  "mt-1 w-full resize-y rounded-md border border-rule bg-surface px-2.5 py-2 text-[0.83rem] leading-relaxed text-petrol outline-none transition-colors placeholder:text-petrol/70 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:opacity-55";

export function SelectionBuilder({
  projects,
  initialContactId,
  fromId,
  editId = null,
}: {
  /** The published portfolio, read fresh on the server. */
  projects: Project[];
  initialContactId: string | null;
  /** Duplicate this selection's contents into the form. */
  fromId: string | null;
  /** Edit this selection in place instead of making a new one. */
  editId?: string | null;
}) {
  const { user } = useAuth();
  const { state: translateState, run: runTranslate } = useTranslate();

  const [contacts, setContacts] = useState<ContactRecord[] | null>(null);
  const [mode, setMode] = useState<"contact" | "manual">("contact");
  const [contactId, setContactId] = useState<string | null>(null);
  const [contactSearch, setContactSearch] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [saveContact, setSaveContact] = useState(true);
  const [recipientName, setRecipientName] = useState("");
  const [locale, setLocale] = useState<Locale | null>(null);
  const [saveLocale, setSaveLocale] = useState(true);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [intro, setIntro] = useState("");
  const [aptSearch, setAptSearch] = useState("");
  const [original, setOriginal] = useState<SelectionDoc | null>(null);
  const [dropped, setDropped] = useState(0);
  const [revokeOriginal, setRevokeOriginal] = useState(true);
  const [phase, setPhase] = useState<Phase>({ at: "idle" });
  const [copied, setCopied] = useState(false);
  const [loadState, setLoadState] = useState<LoadState>(editId ? "pending" : "ready");
  /** The selection being edited, as it was loaded. */
  const [editing, setEditing] = useState<SelectionDoc | null>(null);
  /**
   * The broker's own version of the chat message, once they have touched it.
   * `null` means "the composed one", so a reset is setting it back to null.
   */
  const [waDraft, setWaDraft] = useState<string | null>(null);

  /** A prefill from the URL happens once, whenever the book first arrives. */
  const prefilled = useRef(false);

  /** Every publishable apartment, by `projectSlug/planId`. */
  const catalogue = useMemo(() => {
    const map = new Map<string, { project: Project; plan: UnitPlan }>();
    for (const project of projects) {
      for (const plan of project.plans) {
        if (plan.id) map.set(keyOf({ projectSlug: project.slug, planId: plan.id }), { project, plan });
      }
    }
    return map;
  }, [projects]);

  const chooseContact = (row: ContactRecord) => {
    setMode("contact");
    setContactId(row.id);
    setRecipientName(row.name ?? "");
    if (row.locale) setLocale(row.locale);
  };

  useEffect(
    () =>
      watchContacts(
        (rows) => {
          // Somebody who unsubscribed asked to be left alone; that is not
          // limited to email, so they are not offered here either.
          const live = rows.filter((row) => !row.unsubscribedAt);
          setContacts(live);
          if (!prefilled.current && initialContactId) {
            prefilled.current = true;
            const found = live.find((row) => row.id === initialContactId);
            if (found) chooseContact(found);
          }
        },
        () => setContacts([]),
      ),
    // The prefill reads the initial id once; re-subscribing on every render
    // of the form would reset the broker's choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /**
   * Loading an existing selection, for one of two jobs.
   *
   * Editing keeps every apartment, sold or gone ones included - removing an
   * apartment from a client's page is the broker's decision, not a side
   * effect of opening the form - and keeps each one's snapshot. Duplicating
   * makes a new link, so it copies only what can still be offered and says
   * what it left behind.
   */
  useEffect(() => {
    const sourceId = editId ?? fromId;
    if (!sourceId) return;
    let alive = true;
    readSelectionAdmin(sourceId)
      .then((found) => {
        if (!alive) return;
        if (!found) {
          if (editId) setLoadState("missing");
          return;
        }
        if (editId && found.revokedAt) {
          setLoadState("revoked");
          return;
        }
        setLocale(found.locale);
        setRecipientName(found.recipientName);
        setIntro(found.intro);
        if (found.contactId) {
          setMode("contact");
          setContactId(found.contactId);
        }

        if (editId) {
          setEditing(found);
          setPicked(
            found.items.map((item) => ({
              projectSlug: item.projectSlug,
              planId: item.planId,
              note: item.note,
              snapshot: item.snapshot,
            })),
          );
          setLoadState("ready");
          return;
        }

        setOriginal(found);
        const still = found.items.filter((item) => {
          const entry = catalogue.get(keyOf(item));
          return entry && !entry.plan.soldOut;
        });
        setPicked(
          still.map((item) => ({
            projectSlug: item.projectSlug,
            planId: item.planId,
            note: item.note,
          })),
        );
        setDropped(found.items.length - still.length);
      })
      .catch(() => {
        if (alive && editId) setLoadState("missing");
      });
    return () => {
      alive = false;
    };
  }, [editId, fromId, catalogue]);

  const contact = contacts?.find((row) => row.id === contactId) ?? null;

  const phoneDigits =
    mode === "manual" && isPhoneish(manualPhone) ? normalizePhone(manualPhone) : null;
  const phone = mode === "contact" ? (contact?.phone ?? null) : phoneDigits;

  /**
   * Every picked apartment, joined to the live portfolio. `entry` is null
   * for one that has left it since it was sent - only possible when editing -
   * and then its snapshot is what names it.
   */
  const rows = picked.map((item) => ({
    ...item,
    entry: catalogue.get(keyOf(item)) ?? null,
  }));
  const atLimit = picked.length >= MAX_SELECTION_ITEMS;

  const namesOf = (row: (typeof rows)[number], lang: Locale) => ({
    project: row.entry?.project.name ?? row.snapshot?.projectName ?? "",
    apartment: row.entry ? pick(row.entry.plan.name, lang) : (row.snapshot?.planName ?? ""),
  });

  /** What is written: the kept snapshot, or a fresh one for a new apartment. */
  const itemsFor = (lang: Locale): SelectionItem[] =>
    rows.flatMap((row) => {
      const snapshot =
        row.snapshot ??
        (row.entry
          ? {
              projectName: row.entry.project.name,
              planName: pick(row.entry.plan.name, lang),
              areaSqm: row.entry.plan.areaSqm,
              priceFromUsd: row.entry.plan.priceFromUsd,
            }
          : null);
      return snapshot
        ? [{ projectSlug: row.projectSlug, planId: row.planId, note: row.note.trim(), snapshot }]
        : [];
    });

  const compose = (id: string, lang: Locale) =>
    composeWhatsappSelection({
      locale: lang,
      recipientName,
      intro,
      apartments: rows.map((row) => namesOf(row, lang)),
      link: localeUrl(site.url, lang, `s/${id}`),
    });
  const preview = locale ? compose(editId ?? PLACEHOLDER_ID, locale) : "";
  const tooLong = preview.length > WHATSAPP_LIMIT;

  const togglePick = (project: Project, plan: UnitPlan) => {
    const key = keyOf({ projectSlug: project.slug, planId: plan.id });
    setPicked((current) =>
      current.some((item) => keyOf(item) === key)
        ? current.filter((item) => keyOf(item) !== key)
        : current.length >= MAX_SELECTION_ITEMS
          ? current
          : [...current, { projectSlug: project.slug, planId: plan.id, note: "" }],
    );
  };

  /** By key, because an apartment gone from the portfolio has no plan to pass. */
  const removeKey = (key: string) =>
    setPicked((current) => current.filter((item) => keyOf(item) !== key));

  const setNote = (key: string, note: string) =>
    setPicked((current) =>
      current.map((item) =>
        keyOf(item) === key ? { ...item, note: note.slice(0, SELECTION_LIMITS.note) } : item,
      ),
    );

  const moveUp = (index: number) =>
    setPicked((current) => {
      if (index === 0) return current;
      const next = [...current];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });

  /**
   * Treat what is in the boxes as Georgian and replace it with a draft in the
   * selection's language.
   *
   * `useTranslate` fills only empty languages, so each box is handed over as
   * a value that is "written" everywhere except the target - which makes the
   * one request it sends ask for exactly one language.
   */
  const translate = () => {
    if (!locale || locale === sourceLocale) return;
    const as = (text: string): Localized => {
      const value = {} as Localized;
      for (const code of locales) value[code] = code === locale ? "" : text;
      return value;
    };
    const targets = [
      ...(intro.trim() ? [{ id: "intro", value: as(intro) }] : []),
      ...picked
        .filter((item) => item.note.trim())
        .map((item) => ({ id: keyOf(item), value: as(item.note) })),
    ];
    void runTranslate(targets, sourceLocale, (filled) => {
      for (const entry of filled) {
        if (entry.locale !== locale) continue;
        if (entry.id === "intro") setIntro(entry.text.slice(0, SELECTION_LIMITS.intro));
        else setNote(entry.id, entry.text);
      }
    });
  };

  async function onSubmit() {
    if (!user || phase.at === "busy") return;
    if (!locale) return setPhase({ at: "error", message: ui.selNeedLocale });
    if (rows.length === 0) {
      return setPhase({ at: "error", message: ui.selNeedApartment });
    }

    setPhase({ at: "busy" });
    try {
      // An edit writes three fields and nothing else - no contact is made
      // and nothing is revoked, whatever the form's other state says.
      if (editId && editing) {
        const items = itemsFor(locale);
        await updateSelection(editId, {
          recipientName: recipientName.trim().slice(0, SELECTION_LIMITS.recipientName),
          intro: intro.trim().slice(0, SELECTION_LIMITS.intro),
          items,
        });
        // What was just written becomes the form's own state, snapshots
        // included - so an apartment added in this edit is frozen once, now,
        // and not again on the next save.
        setPicked(items.map((item) => ({ ...item })));
        setWaDraft(null);
        setPhase({
          at: "created",
          saved: true,
          id: editId,
          locale,
          link: localeUrl(site.url, locale, `s/${editId}`),
          message: compose(editId, locale),
          phone: contact?.phone ?? null,
          contactNote: null,
        });
        return;
      }

      let linkedContactId = mode === "contact" ? contactId : null;
      let contactNote: string | null = null;

      // A typed number is looked up in the book before a contact is made, so
      // a second selection to the same person does not make a second person.
      if (mode === "manual" && saveContact && phoneDigits) {
        const existing = contacts?.find((row) => row.phone === phoneDigits);
        if (existing) {
          linkedContactId = existing.id;
          contactNote = ui.selContactExisted;
        } else {
          linkedContactId = await addContact(
            {
              email: null,
              phone: phoneDigits,
              name: manualName.trim() || null,
              locale,
              source: "manual",
              note: null,
            },
            user.uid,
          );
          contactNote = ui.selContactSaved;
        }
      }

      const id = await createSelection(
        {
          locale,
          recipientName: recipientName.trim().slice(0, SELECTION_LIMITS.recipientName),
          contactId: linkedContactId,
          intro: intro.trim().slice(0, SELECTION_LIMITS.intro),
          items: itemsFor(locale),
        },
        user.uid,
      );

      // Both after the create, and neither allowed to fail it: the link
      // exists now, and it is what the broker came here for.
      if (mode === "contact" && contact && contact.locale === null && saveLocale) {
        await updateContact(contact.id, {
          name: contact.name,
          locale,
          source: contact.source,
          note: contact.note,
        }).catch(() => {});
      }
      if (original && revokeOriginal && !original.revokedAt) {
        await revokeSelection(original.id).catch(() => {});
      }

      void warmShareCard(locale, id);
      setWaDraft(null);
      setPhase({
        at: "created",
        saved: false,
        id,
        locale,
        link: localeUrl(site.url, locale, `s/${id}`),
        message: compose(id, locale),
        phone,
        contactNote,
      });
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      setPhase({
        at: "error",
        message: code === "permission-denied" ? ui.selRulesMissing : ui.selCreateFailed,
      });
    }
  }

  function reset() {
    setMode("contact");
    setContactId(null);
    setContactSearch("");
    setManualName("");
    setManualPhone("");
    setRecipientName("");
    setLocale(null);
    setPicked([]);
    setIntro("");
    setOriginal(null);
    setDropped(0);
    setPhase({ at: "idle" });
    setCopied(false);
    setWaDraft(null);
  }

  /* ------------------------------ created ------------------------------ */

  if (phase.at === "created") {
    /*
     * The message, as the broker last left it. Editable here and not in the
     * review step, because this is the first moment the real link exists -
     * and the last moment before WhatsApp, which is where a broker notices
     * the sentence they want to change.
     */
    const text = waDraft ?? phase.message;
    const textTooLong = text.length > WHATSAPP_LIMIT;
    const linkMissing = !text.includes(phase.link);
    const canOpen = text.trim().length > 0 && !textTooLong;
    const waHref = phase.phone
      ? contactWhatsappHref(phase.phone, text)
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    return (
      <SectionCard
        title={phase.saved ? ui.selSaved : ui.selCreated}
        icon={<Check className="size-4 text-brand-600" />}
      >
        <p className="text-[0.8rem] text-petrol/80">
          {phase.saved ? ui.selSavedLead : ui.selCreatedLead}
        </p>
        <p className="rounded-md border border-rule bg-surface-2 px-3 py-2 font-mono text-[0.8rem] break-all text-petrol">
          {phase.link}
        </p>

        <label className="block">
          <FieldLabel
            aside={
              waDraft !== null && (
                <button
                  type="button"
                  onClick={() => setWaDraft(null)}
                  className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-petrol/70 hover:text-brand-700"
                >
                  <RotateCcw className="size-3" />
                  {ui.waResetTemplate}
                </button>
              )
            }
          >
            {ui.selWaPreview}
          </FieldLabel>
          <textarea
            value={text}
            onChange={(event) => setWaDraft(event.target.value)}
            rows={9}
            lang={localeMeta[phase.locale].htmlLang}
            className={TEXTAREA}
          />
          <FieldHint>
            {ui.selWaEditHint} {text.length} / {WHATSAPP_LIMIT}
          </FieldHint>
          {textTooLong && <p className="mt-1 text-[0.76rem] text-danger">{ui.selWaTooLong}</p>}
          {linkMissing && <p className="mt-1 text-[0.76rem] text-danger">{ui.selWaNoLink}</p>}
        </label>

        <div className="flex flex-wrap gap-2">
          {canOpen ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3.5 text-[0.82rem] font-medium text-on-brand transition-colors hover:bg-brand-700"
            >
              <WhatsAppIcon className="size-4" />
              {ui.selOpenWhatsapp}
            </a>
          ) : (
            <Button variant="primary" disabled icon={<WhatsAppIcon className="size-4" />}>
              {ui.selOpenWhatsapp}
            </Button>
          )}
          <Button
            icon={copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            onClick={() => {
              void navigator.clipboard
                ?.writeText(phase.link)
                .then(() => setCopied(true))
                .catch(() => {});
            }}
          >
            {copied ? ui.selCopied : ui.selCopyLink}
          </Button>
          <a
            href={`/${phase.locale}/s/${phase.id}?preview`}
            target="_blank"
            rel="noopener noreferrer"
            title={ui.selPreviewHint}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-rule px-3.5 text-[0.82rem] font-medium text-petrol transition-colors hover:border-petrol/30"
          >
            <ExternalLink className="size-3.5" />
            {ui.selPreview}
          </a>
        </div>
        {phase.contactNote && (
          <p className="text-[0.76rem] text-petrol/70">{phase.contactNote}</p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-rule pt-3">
          {/* Back into the form. On the edit screen the form is still here,
              filled in; after a create, the link now has an edit screen of
              its own, and a reload there reopens this selection. */}
          {editId ? (
            <Button icon={<Pencil className="size-3.5" />} onClick={() => setPhase({ at: "idle" })}>
              {ui.selKeepEditing}
            </Button>
          ) : (
            <ButtonLink
              href={`/admin/selections/${phase.id}`}
              icon={<Pencil className="size-3.5" />}
            >
              {ui.selEdit}
            </ButtonLink>
          )}
          <ButtonLink href="/admin/selections" icon={<List className="size-3.5" />}>
            {ui.selAllSelections}
          </ButtonLink>
          {editId ? (
            <ButtonLink href="/admin/selections/new" icon={<Plus className="size-3.5" />}>
              {ui.selectionNew}
            </ButtonLink>
          ) : (
            <Button icon={<Plus className="size-3.5" />} onClick={reset}>
              {ui.selectionNew}
            </Button>
          )}
        </div>
      </SectionCard>
    );
  }

  /* -------------------------------- form ------------------------------- */

  if (loadState === "pending") return <EmptyState text={ui.loading} />;
  if (loadState !== "ready") {
    return (
      <EmptyState
        text={loadState === "revoked" ? ui.selEditRevoked : ui.selEditNotFound}
        action={
          <ButtonLink href="/admin/selections" icon={<List className="size-3.5" />}>
            {ui.selAllSelections}
          </ButtonLink>
        }
      />
    );
  }

  const busy = phase.at === "busy";
  /** The edit screen has no language step, so the steps after it move up. */
  const step = (n: number) => (editId && n > 1 ? n - 1 : n);
  const needle = contactSearch.trim().toLowerCase();
  // Numbers are stored as digits, so "+995 555" is searched as "995555".
  const needleDigits = needle.replace(/\D/g, "");
  const contactMatches = (contacts ?? [])
    .filter(
      (row) =>
        !needle ||
        (row.name?.toLowerCase().includes(needle) ?? false) ||
        (needleDigits !== "" && (row.phone?.includes(needleDigits) ?? false)) ||
        (row.email?.includes(needle) ?? false),
    )
    .slice(0, 8);

  const aptNeedle = aptSearch.trim().toLowerCase();
  const shownProjects = projects.filter(
    (project) =>
      !aptNeedle ||
      project.name.toLowerCase().includes(aptNeedle) ||
      locales.some((code) => project.location[code].toLowerCase().includes(aptNeedle)) ||
      locales.some((code) => project.district[code].toLowerCase().includes(aptNeedle)),
  );

  return (
    <div className="flex flex-col gap-6">
      {original && (
        <Callout>
          {ui.selDuplicateOf} {formatWhen(original.createdAt ? new Date(original.createdAt) : null)}.
          {dropped > 0 && ` ${ui.selDuplicateDropped(dropped)}`}
        </Callout>
      )}

      {/* 1. Who */}
      <Step
        n={1}
        title={ui.selStepRecipient}
        hint={editId ? ui.selEditFixedHint : ui.selRecipientHint}
      >
        {editId && editing ? (
          // Fixed on the edit screen: shown, so the broker knows whose link
          // this is, and not a control, for the reason in the hint above.
          <p className="flex items-center gap-2.5 rounded-md border border-rule bg-surface-2 px-3 py-2 text-[0.82rem] text-petrol">
            <User className="size-4 shrink-0 text-petrol/70" />
            <span className="min-w-0 flex-1 truncate">
              {contact?.name || editing.recipientName || ui.selNoRecipient}
              {contact?.phone && (
                <span className="text-petrol/70"> · +{contact.phone}</span>
              )}
            </span>
            <span className="shrink-0 text-[0.74rem] font-medium text-petrol/80">
              {localeMeta[editing.locale].endonym}
            </span>
          </p>
        ) : (
        <>
        {/* The step title already asks the question, so the switch carries no
            label of its own - a second "who" over it read as a stutter. */}
        <div
          role="group"
          aria-label={ui.selStepRecipient}
          className="flex gap-1 rounded-lg border border-rule bg-surface p-1"
        >
          {(["contact", "manual"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-[0.78rem] font-medium transition-colors",
                mode === value ? "bg-petrol text-ivory" : "text-petrol/80 hover:bg-petrol/6",
              )}
            >
              {value === "contact" ? ui.selRecipientContact : ui.selRecipientManual}
            </button>
          ))}
        </div>

        {mode === "contact" &&
          (contact ? (
            <div className="flex items-center gap-2.5 rounded-md border border-brand-600/40 bg-brand-600/6 px-3 py-2">
              <User className="size-4 shrink-0 text-brand-700" />
              <span className="min-w-0 flex-1 text-[0.82rem] text-petrol">
                <span className="block truncate font-medium">
                  {contact.name || contact.phone || contact.email}
                </span>
                <span className="block truncate text-[0.72rem] text-petrol/70">
                  {[contact.phone ? `+${contact.phone}` : null, contact.email]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <Button size="sm" onClick={() => setContactId(null)} disabled={busy}>
                {ui.selChangeContact}
              </Button>
            </div>
          ) : (
            <div>
              <label className={cn(FIELD_SHELL, "border-rule")}>
                <Search className="size-3.5 shrink-0 text-petrol/70" />
                <span className="sr-only">{ui.selSearchContacts}</span>
                <input
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder={ui.selSearchContacts}
                  disabled={busy}
                  className={FIELD_INPUT}
                />
              </label>
              {contacts === null ? (
                <p className="mt-2 text-[0.76rem] text-petrol/70">{ui.loading}</p>
              ) : contactMatches.length === 0 ? (
                <p className="mt-2 text-[0.76rem] text-petrol/70">{ui.selNoContactMatch}</p>
              ) : (
                <ul className="mt-2 overflow-hidden rounded-md border border-rule">
                  {contactMatches.map((row) => (
                    <li key={row.id} className="border-b border-rule/60 last:border-0">
                      <button
                        type="button"
                        onClick={() => chooseContact(row)}
                        disabled={busy}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-petrol/3"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.8rem] text-petrol">
                            {row.name || row.phone || row.email}
                          </span>
                          <span className="block truncate text-[0.7rem] text-petrol/70">
                            {[row.phone ? `+${row.phone}` : null, row.email]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-[0.72rem] text-petrol/70">
                          {row.locale ? localeMeta[row.locale].label : "-"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

        {mode === "manual" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.selManualName}
              value={manualName}
              onChange={(value) => {
                setManualName(value);
                setRecipientName(value);
              }}
              disabled={busy}
            />
            <PhoneField
              label={ui.selManualPhone}
              hint={ui.selManualPhoneHint}
              value={manualPhone}
              onChange={setManualPhone}
              disabled={busy}
            />
            {phoneDigits && (
              <label className="flex items-center gap-2 text-[0.8rem] text-petrol sm:col-span-2">
                <input
                  type="checkbox"
                  checked={saveContact}
                  onChange={(event) => setSaveContact(event.target.checked)}
                  disabled={busy}
                  className="size-3.5 accent-brand-600"
                />
                {ui.selSaveContact}
              </label>
            )}
          </div>
        )}
        </>
        )}

        <Field
          label={ui.selAddressAs}
          hint={ui.selAddressAsHint}
          value={recipientName}
          onChange={(value) => setRecipientName(value.slice(0, SELECTION_LIMITS.recipientName))}
          disabled={busy}
        />
      </Step>

      {/* 2. Language - not on the edit screen, where it is fixed. */}
      {!editId && (
      <Step n={2} title={ui.selStepLanguage} hint={ui.selLanguageHint}>
        <div className="max-w-xs">
          <SelectField
            label={ui.selStepLanguage}
            value={locale ?? ""}
            choices={localeChoices}
            onChange={(value) => setLocale(value ? (value as Locale) : null)}
            disabled={busy}
          />
        </div>
        {mode === "contact" && contact && contact.locale === null && (
          <>
            <p className="text-[0.76rem] text-petrol/70">{ui.selLanguageMissing}</p>
            {locale && (
              <label className="flex items-center gap-2 text-[0.8rem] text-petrol">
                <input
                  type="checkbox"
                  checked={saveLocale}
                  onChange={(event) => setSaveLocale(event.target.checked)}
                  disabled={busy}
                  className="size-3.5 accent-brand-600"
                />
                {ui.selSaveLocale}
              </label>
            )}
          </>
        )}
      </Step>
      )}

      {/* 3. Apartments */}
      <Step n={step(3)} title={ui.selStepApartments} hint={ui.selApartmentsHint}>
        <div className="flex flex-wrap items-center gap-3">
          <label className={cn(FIELD_SHELL, "max-w-sm flex-1 border-rule")}>
            <Search className="size-3.5 shrink-0 text-petrol/70" />
            <span className="sr-only">{ui.selSearchApartments}</span>
            <input
              value={aptSearch}
              onChange={(event) => setAptSearch(event.target.value)}
              placeholder={ui.selSearchApartments}
              disabled={busy}
              className={FIELD_INPUT}
            />
          </label>
          <span className="text-[0.78rem] font-medium text-petrol tabular-nums">
            {picked.length} / {MAX_SELECTION_ITEMS}
          </span>
        </div>

        {shownProjects.length === 0 ? (
          <EmptyState text={ui.selNoApartments} />
        ) : (
          <div className="max-h-120 overflow-y-auto rounded-md border border-rule">
            {shownProjects.map((project) => (
              <div key={project.slug} className="border-b border-rule last:border-0">
                <p className="sticky top-0 z-10 flex items-center gap-1.5 bg-surface-2 px-3 py-1.5 text-[0.76rem] font-semibold text-petrol">
                  <span>
                    {project.name}
                    <span className="font-normal text-petrol/70">
                      {" · "}
                      {pick(project.location, sourceLocale)}
                    </span>
                  </span>
                  {/* This list is the one way a VIP project reaches a client,
                      so the broker should see which ones are closed. */}
                  {project.visibility === "vip" && (
                    <Badge tone="purple" title={ui.vipBadgeTitle}>
                      {ui.vipBadge}
                    </Badge>
                  )}
                </p>
                {project.plans.map((plan, index) => {
                  const on = picked.some(
                    (item) => item.projectSlug === project.slug && item.planId === plan.id,
                  );
                  const blocked = plan.soldOut || !plan.id;
                  // A sold apartment already in a selection being edited can
                  // still be unticked; it just cannot be ticked anew.
                  const locked = !on && (blocked || atLimit);
                  return (
                    <label
                      key={plan.id || `row-${index}`}
                      className={cn(
                        "flex items-start gap-2.5 border-t border-rule/60 px-3 py-2 transition-colors",
                        on ? "bg-brand-600/6" : "hover:bg-petrol/3",
                        locked && "opacity-55",
                        locked ? "cursor-not-allowed" : "cursor-pointer",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => togglePick(project, plan)}
                        disabled={busy || locked}
                        className="mt-0.5 size-3.5 shrink-0 accent-brand-600"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.8rem] text-petrol">
                          {pick(plan.name, sourceLocale)}
                        </span>
                        {!plan.id && (
                          <span className="mt-0.5 block text-[0.7rem] text-petrol/70">
                            {ui.selPlanNoId}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right text-[0.74rem] text-petrol/80 tabular-nums">
                        {plan.soldOut
                          ? (plan.boardPlan ? ui.planUnavailable : ui.planSoldOut)
                          : `${plan.areaSqm} m² · $${formatAmount(plan.priceFromUsd)}`}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </Step>

      {/* 4. Notes */}
      <Step n={step(4)} title={ui.selStepNotes} hint={ui.selNotesHint}>
        <label className="block">
          <FieldLabel>{ui.selIntro}</FieldLabel>
          <textarea
            value={intro}
            onChange={(event) => setIntro(event.target.value.slice(0, SELECTION_LIMITS.intro))}
            rows={3}
            disabled={busy}
            lang={locale ? localeMeta[locale].htmlLang : undefined}
            placeholder={ui.selIntroPlaceholder}
            className={TEXTAREA}
          />
          <FieldHint>
            {intro.length} / {SELECTION_LIMITS.intro}
          </FieldHint>
        </label>

        {rows.map((row, index) => {
          const key = keyOf(row);
          const { project, apartment } = namesOf(row, sourceLocale);
          const note = row.note;
          return (
            <div key={key} className="rounded-md border border-rule bg-surface-2/60 p-3">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[0.8rem] font-medium text-petrol">
                  {index + 1}. {project} · {apartment}
                </span>
                {/* What the client now sees on this card, said here too, so
                    keeping or removing it is a decision made knowingly. */}
                {row.entry?.plan.soldOut && <Badge>{row.entry.plan.boardPlan ? ui.planUnavailable : ui.planSoldOut}</Badge>}
                {!row.entry && <Badge tone="amber">{ui.selNoLongerThere}</Badge>}
                <IconButton
                  variant="ghost"
                  label={ui.selMoveUp}
                  icon={<ArrowUp className="size-3.5" />}
                  onClick={() => moveUp(index)}
                  disabled={busy || index === 0}
                />
                <IconButton
                  variant="ghost"
                  label={ui.selRemove}
                  icon={<X className="size-3.5" />}
                  onClick={() => removeKey(key)}
                  disabled={busy}
                />
              </div>
              <label className="mt-2 block">
                <span className="sr-only">{ui.selNote}</span>
                <textarea
                  value={note}
                  onChange={(event) => setNote(key, event.target.value)}
                  rows={2}
                  disabled={busy}
                  lang={locale ? localeMeta[locale].htmlLang : undefined}
                  placeholder={ui.selNotePlaceholder}
                  className={TEXTAREA}
                />
                <FieldHint>
                  {note.length} / {SELECTION_LIMITS.note}
                </FieldHint>
              </label>
            </div>
          );
        })}

        {locale && locale !== sourceLocale && (intro.trim() || picked.some((item) => item.note.trim())) && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                icon={<Languages className="size-3.5" />}
                onClick={translate}
                busy={translateState.phase === "busy"}
                disabled={busy || translateState.phase === "busy"}
              >
                {`${ui.selTranslate} (${localeMeta[locale].label})`}
              </Button>
              {translateState.phase === "done" && (
                <span className="text-[0.76rem] text-petrol/70">
                  {ui.translateDone(translateState.filled)}
                  {translateState.failed > 0 && ` · ${ui.translateSomeFailed(translateState.failed)}`}
                </span>
              )}
              {translateState.phase === "error" && (
                <span className="text-[0.76rem] text-danger">{translateState.message}</span>
              )}
            </div>
            <p className="text-[0.72rem] leading-relaxed text-petrol/70">{ui.selTranslateHint}</p>
          </div>
        )}
      </Step>

      {/* 5. Review */}
      <Step n={step(5)} title={ui.selStepReview}>
        {locale && rows.length > 0 && (
          <div>
            <FieldLabel>{ui.selWaPreview}</FieldLabel>
            <pre
              lang={localeMeta[locale].htmlLang}
              className="mt-1 max-h-72 overflow-y-auto rounded-md border border-rule bg-surface-2 px-3 py-2 font-sans text-[0.8rem] leading-relaxed whitespace-pre-wrap text-petrol"
            >
              {preview}
            </pre>
            <FieldHint>
              {ui.selWaPreviewNote} {preview.length} / {WHATSAPP_LIMIT}
            </FieldHint>
            {tooLong && (
              <p className="mt-1 text-[0.76rem] text-danger">{ui.selWaTooLong}</p>
            )}
          </div>
        )}

        {original && !original.revokedAt && (
          <label className="flex items-start gap-2 text-[0.8rem] text-petrol">
            <input
              type="checkbox"
              checked={revokeOriginal}
              onChange={(event) => setRevokeOriginal(event.target.checked)}
              disabled={busy}
              className="mt-0.5 size-3.5 accent-brand-600"
            />
            <span>
              {ui.selRevokeOriginal}
              <span className="block text-[0.72rem] text-petrol/70">
                {ui.selRevokeOriginalHint}
              </span>
            </span>
          </label>
        )}

        {phase.at === "error" && <Callout tone="danger">{phase.message}</Callout>}

        <div>
          {/* Not held back by a message that is too long: the text is
              editable on the next screen, before anything is sent. */}
          <Button
            variant="primary"
            onClick={() => void onSubmit()}
            busy={busy}
            disabled={busy || !locale || rows.length === 0}
          >
            {editId ? ui.selSave : ui.selCreate}
          </Button>
        </div>
      </Step>
    </div>
  );
}
