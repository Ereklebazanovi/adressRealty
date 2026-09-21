"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  ExternalLink,
  Fingerprint,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
  ListChecks,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteProject,
  readProject,
  readProjectLocations,
  saveProject,
  slugExists,
} from "@/lib/firebase/projects-admin";
import {
  ALL_AMENITIES,
  ALL_STATUSES,
  blankProjectDoc,
  isValidSlug,
  parseProjectDoc,
  projectProblems,
  slugify,
  type ProjectDoc,
} from "@/lib/projects";
import { defaultLocale, type Locale, type Localized } from "@/lib/i18n";
import type { LocationOption } from "@/lib/locations";
import { cn } from "@/lib/utils";
import { Field } from "./field";
import {
  ChipToggles,
  LocaleSwitch,
  SelectField,
  type Choice,
} from "./controls";
import {
  Badge,
  Button,
  ButtonLink,
  Callout,
  EmptyState,
  SectionCard,
} from "./ui";
import {
  DerivedFromPlans,
  GalleryEditor,
  PlansEditor,
  planDraftsOf,
  type PlanDraft,
} from "./array-editors";
import { LocalizedEditor } from "./localized-editor";
import { LocationField } from "./location-field";
import { ImageUpload } from "./image-upload";
import { amenityLabel, statusLabel, ui } from "./copy";
import { refreshSite } from "./refresh-site";
import { useAuth } from "./auth-provider";

/**
 * The project editor — create and update.
 *
 * Numbers and the plan rows are held as strings while being edited and go
 * through `parseProjectDoc` on save, which is the same function the read path
 * uses. So the editor cannot write a document the site would then refuse to
 * understand, and "what is stored" has exactly one definition.
 *
 * `projectProblems` is kept separate from parsing and is *not* a save gate:
 * a half-written project has to be savable, or the broker loses an afternoon's
 * work to a missing ROI string. It gates being publishable, and the checklist
 * at the top says which fields are still open - and says out loud that they
 * are not stopping the save.
 *
 * One active language runs the whole form: the location box, the apartment
 * names and the texts panel all write into the slot it names. The site still
 * requires Azerbaijani of every translatable field, but requiring it is not
 * the same as making it the language you have to *start* in, which is what
 * the form used to do to a Georgian broker with no explanation.
 */

const statusChoices: Choice[] = ALL_STATUSES.map((status) => ({
  value: status,
  label: statusLabel(status),
}));

const amenityChoices: Choice[] = ALL_AMENITIES.map((amenity) => ({
  value: amenity,
  label: amenityLabel(amenity),
}));

const quarterChoices: Choice[] = [1, 2, 3, 4].map((q) => ({
  value: String(q),
  label: `Q${q}`,
}));

/**
 * The whole form as one value.
 *
 * Numbers and plan rows live here as strings: an input bound to a number
 * cannot hold "12" on the way to "120" without the cursor fighting the parse.
 * One object rather than four pieces of state so a load is a single
 * assignment — which is also what keeps the effect below from setting state
 * synchronously and cascading renders.
 */
type Draft = {
  doc: ProjectDoc;
  plans: PlanDraft[];
  numbers: {
    floors: string;
    pricePerSqmUsd: string;
    handoverYear: string;
    order: string;
  };
  /** `true` means the building is delivered and has no handover date. */
  delivered: boolean;
};

function blankDraft(): Draft {
  const doc = blankProjectDoc();
  return {
    doc,
    plans: [],
    numbers: {
      floors: "",
      pricePerSqmUsd: "",
      handoverYear: String(doc.handover?.year ?? ""),
      order: "",
    },
    delivered: doc.handover === null,
  };
}

function draftOf(found: ProjectDoc): Draft {
  return {
    doc: found,
    plans: planDraftsOf(found.plans),
    numbers: {
      floors: found.floors ? String(found.floors) : "",
      pricePerSqmUsd: found.pricePerSqmUsd ? String(found.pricePerSqmUsd) : "",
      handoverYear: String(found.handover?.year ?? new Date().getFullYear() + 2),
      order: found.order ? String(found.order) : "",
    },
    delivered: found.handover === null,
  };
}

export function ProjectEditor({ slug }: { slug: string | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const creating = slug === null;

  const [draft, setDraft] = useState<Draft>(blankDraft);
  const { doc, plans, numbers, delivered } = draft;

  const [activeLocale, setActiveLocale] = useState<Locale>(defaultLocale);
  /**
   * What the location field suggests. Empty until the read lands, which is
   * the right failure mode: the field is a free-text input either way, so a
   * slow or failed read costs autocomplete and never the ability to save.
   */
  const [locations, setLocations] = useState<LocationOption[]>([]);

  const [loading, setLoading] = useState(!creating);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOnce, setSavedOnce] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [slugTaken, setSlugTaken] = useState(false);
  /**
   * Whether the broker has written the slug themselves.
   *
   * The slug trails the project name while creating, which is the right
   * default - but it used to do so on *every* keystroke, so fixing a typo in
   * the name after hand-editing the URL silently threw that edit away. Once
   * they have touched it, it is theirs.
   */
  const [slugTouched, setSlugTouched] = useState(false);
  /**
   * Whether the checklist of what is still missing is expanded.
   *
   * Closed on a new project and open on an existing one, because those are
   * two different errands: one is filling a blank form, where thirteen bullets
   * about fields nobody has reached yet is just noise, and the other is coming
   * back to finish something, where the list is the reason for the visit. The
   * count stays on the line either way, so nothing is actually hidden.
   */
  const [checklistOpen, setChecklistOpen] = useState(!creating);
  const [refresh, setRefresh] = useState<"refreshed" | "delayed" | null>(null);

  /**
   * Load an existing project.
   *
   * A create needs nothing here — `blankDraft` already is the initial state,
   * so there is no work to do and no state to set in the effect body.
   */
  useEffect(() => {
    if (creating) return;

    let alive = true;
    readProject(slug)
      .then((found) => {
        if (!alive) return;
        if (!found) {
          setError(ui.projectNotFound);
          setLoading(false);
          return;
        }
        setDraft(draftOf(found));
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError(ui.projectLoadError);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug, creating]);

  /** The suggestion list, read once. Unlike the project, it is never fatal. */
  useEffect(() => {
    let alive = true;
    readProjectLocations()
      .then((found) => alive && setLocations(found))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  /** Every edit goes through here, so "saved" is cleared in exactly one place. */
  const edit = (change: (current: Draft) => Draft) => {
    setDraft(change);
    setSavedOnce(false);
    setRefresh(null);
  };

  /**
   * The document as it would be stored, run through the real parser.
   *
   * Everything downstream — the problems banner, the derived figures, the
   * save — reads this rather than the raw form state, so all three agree.
   */
  const parsed = useMemo(
    () =>
      parseProjectDoc(doc.slug, {
        ...doc,
        floors: numbers.floors,
        pricePerSqmUsd: numbers.pricePerSqmUsd,
        order: numbers.order,
        handover: delivered
          ? null
          : { year: numbers.handoverYear, quarter: doc.handover?.quarter ?? 4 },
        plans,
      }),
    [doc, numbers, delivered, plans],
  );

  const problems = useMemo(() => projectProblems(parsed), [parsed]);
  const problemFields = useMemo(
    () => new Set(problems.map((problem) => problem.field)),
    [problems],
  );

  const patch = (fields: Partial<ProjectDoc>) =>
    edit((current) => ({ ...current, doc: { ...current.doc, ...fields } }));

  const patchNumbers = (fields: Partial<Draft["numbers"]>) =>
    edit((current) => ({
      ...current,
      numbers: { ...current.numbers, ...fields },
    }));

  const setLocalized = (
    field: "location" | "district" | "highlight" | "about" | "imageAlt",
    locale: Locale,
    value: string,
  ) =>
    edit((current) => ({
      ...current,
      doc: {
        ...current.doc,
        [field]: { ...current.doc[field], [locale]: value },
      },
    }));

  const toggleAmenity = (value: string) =>
    edit((current) => {
      const has = current.doc.amenities.includes(value as never);
      return {
        ...current,
        doc: {
          ...current.doc,
          // Appended rather than inserted in canonical order: this array's
          // order is the order the amenity grid renders on the project page.
          amenities: has
            ? current.doc.amenities.filter((entry) => entry !== value)
            : [...current.doc.amenities, value as never],
        },
      };
    });

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy) return;

    if (!isValidSlug(parsed.slug)) {
      setError(ui.fieldSlugInvalid);
      return;
    }

    setBusy(true);
    setError(null);
    setSlugTaken(false);
    try {
      // Only on create: an update writes to the id it already owns, and the
      // field is locked, so there is nothing to collide with.
      if (creating && (await slugExists(parsed.slug))) {
        setSlugTaken(true);
        setError(ui.fieldSlugTaken);
        setBusy(false);
        return;
      }

      await saveProject(parsed, user.uid);
      setSavedOnce(true);
      // They have just tried to put this live, so what is still open stops
      // being noise and becomes the answer to "why is it not on the site".
      if (problems.length > 0) setChecklistOpen(true);
      // The site is prerendered, so a save alone is not visible yet.
      setRefresh(await refreshSite(user));

      if (creating) {
        // Land on the project's own URL, so a reload reopens what was created
        // rather than a second blank form.
        router.replace(`/admin/projects/${parsed.slug}`);
        return;
      }
    } catch {
      setError(ui.projectSaveError);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (creating || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteProject(doc.slug);
      await refreshSite(user);
      router.replace("/admin/projects");
    } catch {
      setError(ui.projectDeleteError);
      setBusy(false);
    }
  }

  if (loading) return <EmptyState text={ui.loading} />;

  if (error === ui.projectNotFound) {
    return (
      <div className="flex flex-col gap-3">
        <BackLink />
        <EmptyState text={ui.projectNotFound} />
      </div>
    );
  }

  const ready = problems.length === 0;

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <BackLink />
          <span className="h-4 w-px bg-rule" />
          <h1 className="truncate text-[1.05rem] leading-tight font-semibold tracking-tight text-petrol">
            {creating ? ui.projectNew : doc.name || doc.slug}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone={ready ? "positive" : "neutral"} dot>
            {ready ? ui.publishable : ui.notPublishable}
          </Badge>
          {/* Only once the project exists and would actually render: the site
              holds back an unpublishable one, so the link would 404. */}
          {!creating && ready && (
            <ButtonLink
              size="sm"
              href={`/ka/projects/${doc.slug}`}
              target="_blank"
              rel="noreferrer"
              icon={<ExternalLink className="size-3.5" />}
            >
              {ui.actionPreview}
            </ButtonLink>
          )}
        </div>
      </div>

      {/*
       * What is still open, as a checklist rather than as an alarm.
       *
       * This was a warning triangle over thirteen bullets, shown the instant a
       * blank form opened - which reads as "you have already done something
       * wrong" before a single field has been touched. It is neither an error
       * nor a save gate: `projectProblems` decides when the site will show a
       * project, and the note at the bottom says so in as many words, because
       * a broker who believes their afternoon's work will not save is a broker
       * who stops working.
       */}
      {problems.length > 0 && (
        <div className="rounded-md border border-rule bg-surface-2 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-semibold text-petrol/80">
              <ListChecks className="size-3.5 shrink-0 text-petrol/45" />
              {checklistOpen
                ? ui.checklistHeading
                : ui.checklistCount(problems.length)}
            </p>
            <button
              type="button"
              onClick={() => setChecklistOpen((open) => !open)}
              aria-expanded={checklistOpen}
              className="text-[0.74rem] font-medium text-petrol/55 underline-offset-2 transition-colors hover:text-brand-700 hover:underline"
            >
              {checklistOpen ? ui.checklistHide : ui.checklistShow}
            </button>
          </div>

          {checklistOpen && (
            <>
              <ul className="mt-1.5 flex flex-col gap-0.5">
                {problems.map((problem) => (
                  <li
                    key={`${problem.field}-${problem.message}`}
                    className="text-[0.76rem] leading-relaxed text-petrol/65"
                  >
                    · {problem.message}
                  </li>
                ))}
              </ul>
              <p className="mt-2 border-t border-rule pt-2 text-[0.72rem] leading-relaxed text-petrol/55">
                {ui.checklistNote}
              </p>
            </>
          )}
        </div>
      )}

      {/* ---------------------------- identity ---------------------------- */}
      <SectionCard
        icon={<Fingerprint className="size-3.5" />}
        title={ui.projectIdentity}
        // The location is written one language at a time, so the switcher has
        // to be reachable from the panel that holds it — the same single piece
        // of state the apartments and the texts panel read.
        aside={
          <LocaleSwitch
            active={activeLocale}
            onChange={setActiveLocale}
            disabled={busy}
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.fieldName}
              hint={ui.fieldNameHint}
              value={doc.name}
              onChange={(value) =>
                // The slug follows the name until it is touched, and only
                // while creating — an existing project's URL must not move
                // underneath it. `slugTouched` is what makes the first half of
                // that sentence true: without it, typing in the name went on
                // overwriting a hand-written URL for as long as the form was
                // open.
                patch(
                  creating && !slugTouched
                    ? { name: value, slug: slugify(value) }
                    : { name: value },
                )
              }
              placeholder="Next Address Batumi"
              disabled={busy}
            />

            <Field
              label={ui.fieldDeveloper}
              value={doc.developer}
              onChange={(value) => patch({ developer: value })}
              placeholder="Orbi Group"
              disabled={busy}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Field
                label={ui.fieldSlug}
                hint={creating ? ui.fieldSlugHint : ui.fieldSlugLocked}
                value={doc.slug}
                onChange={(value) => {
                  patch({ slug: slugify(value) });
                  setSlugTaken(false);
                  setSlugTouched(true);
                }}
                placeholder="next-address-batumi"
                disabled={busy || !creating}
                invalid={slugTaken || problemFields.has("slug")}
              />
              {(slugTaken || problemFields.has("slug")) && (
                <p className="mt-1 text-[0.73rem] text-danger">
                  {slugTaken ? ui.fieldSlugTaken : ui.fieldSlugInvalid}
                </p>
              )}
            </div>

            <Field
              label={ui.fieldOrder}
              hint={ui.fieldOrderHint}
              value={numbers.order}
              onChange={(value) => patchNumbers({ order: value })}
              inputMode="numeric"
              placeholder="10"
              disabled={busy}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {/* Free text with suggestions, not a list of cities. See
                `components/admin/location-field.tsx`. */}
            <LocationField
              value={doc.location}
              locale={activeLocale}
              onChange={(location: Localized) => patch({ location })}
              options={locations}
              disabled={busy}
              invalid={problemFields.has("location")}
            />
            <SelectField
              label={ui.fieldStatus}
              value={doc.status}
              choices={statusChoices}
              onChange={(value) =>
                patch({ status: value as ProjectDoc["status"] })
              }
              disabled={busy}
            />
          </div>
        </div>
      </SectionCard>

      {/* ----------------------------- facts ------------------------------ */}
      <SectionCard
        icon={<Building2 className="size-3.5" />}
        title={ui.projectFacts}
      >
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.fieldFloors}
              value={numbers.floors}
              onChange={(value) => patchNumbers({ floors: value })}
              inputMode="numeric"
              placeholder="34"
              disabled={busy}
            />
            <Field
              label={ui.fieldRoi}
              hint={ui.fieldRoiHint}
              value={doc.roi}
              onChange={(value) => patch({ roi: value })}
              placeholder="8-10%"
              disabled={busy}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.fieldPricePerSqm}
              hint={ui.fieldPricePerSqmHint}
              value={numbers.pricePerSqmUsd}
              onChange={(value) => patchNumbers({ pricePerSqmUsd: value })}
              inputMode="numeric"
              placeholder="1450"
              disabled={busy}
            />
            <Field
              label={ui.fieldMapQuery}
              hint={ui.fieldMapQueryHint}
              value={doc.mapQuery}
              onChange={(value) => patch({ mapQuery: value })}
              placeholder="41.6459, 41.6403"
              disabled={busy}
            />
          </div>

          {/* Handover is one field with two shapes — a date, or "delivered". */}
          <div className="rounded-md border border-rule bg-surface-2/60 p-3">
            <label className="flex cursor-pointer items-center gap-2 text-[0.8rem] text-petrol/85">
              <input
                type="checkbox"
                checked={delivered}
                onChange={(event) =>
                  edit((current) => ({
                    ...current,
                    delivered: event.target.checked,
                  }))
                }
                disabled={busy}
                className="size-3.5 accent-[#a54c2a]"
              />
              <span className="font-medium">{ui.fieldHandover}:</span>
              {ui.fieldHandoverDelivered}
            </label>

            {!delivered && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field
                  label={ui.fieldHandoverYear}
                  value={numbers.handoverYear}
                  onChange={(value) => patchNumbers({ handoverYear: value })}
                  inputMode="numeric"
                  placeholder="2027"
                  disabled={busy}
                />
                <SelectField
                  label={ui.fieldHandoverQuarter}
                  value={String(doc.handover?.quarter ?? 4)}
                  choices={quarterChoices}
                  onChange={(value) =>
                    patch({
                      handover: {
                        year: Number(numbers.handoverYear) || 0,
                        quarter: Number(value),
                      },
                    })
                  }
                  disabled={busy}
                />
              </div>
            )}
          </div>

          <ImageUpload
            label={ui.fieldImage}
            value={doc.image}
            aspect="wide"
            disabled={busy}
            onUploaded={(image) => patch({ image: image.url })}
            onClear={() => patch({ image: "" })}
          />
        </div>
      </SectionCard>

      {/* ----------------------------- plans ------------------------------ */}
      <SectionCard
        icon={<LayoutGrid className="size-3.5" />}
        title={ui.projectPlansHeading}
        // What this panel is for, said where somebody who has never sold a
        // building can read it. "Apartments and layouts" is obvious to a
        // broker and opaque to everyone else, and the first person to open
        // this screen got as far as here and stopped.
        hint={ui.planSectionHint}
        // The apartments carry localized names, so the language switcher has
        // to be reachable from here rather than only from the texts panel
        // further down. Same state, two places to reach it.
        aside={
          <LocaleSwitch
            active={activeLocale}
            onChange={setActiveLocale}
            disabled={busy}
          />
        }
      >
        <PlansEditor
          rows={plans}
          onChange={(rows) => edit((current) => ({ ...current, plans: rows }))}
          // The same active language as the texts panel below, so a project
          // is translated in one pass rather than in two switchers.
          locale={activeLocale}
          disabled={busy}
        />
        <DerivedFromPlans rows={plans} locale={activeLocale} />
      </SectionCard>

      {/* --------------------------- amenities ---------------------------- */}
      <SectionCard
        icon={<Sparkles className="size-3.5" />}
        title={ui.projectAmenities}
      >
        <ChipToggles
          label={ui.projectAmenities}
          options={amenityChoices}
          selected={doc.amenities}
          onToggle={toggleAmenity}
          disabled={busy}
        />
        <p className="mt-3 text-[0.74rem] leading-relaxed text-petrol/55">
          {ui.amenityOrderNote}{" "}
          <span className="text-petrol/80">
            {doc.amenities.length
              ? doc.amenities.map((a) => amenityLabel(a)).join(" · ")
              : ui.amenityNone}
          </span>
        </p>
      </SectionCard>

      {/* ---------------------------- gallery ----------------------------- */}
      <SectionCard
        icon={<ImageIcon className="size-3.5" />}
        title={ui.projectGallery}
      >
        <GalleryEditor
          rows={doc.gallery}
          onChange={(rows) => patch({ gallery: rows })}
          // Applied against current state, so a ten-file batch appends ten
          // images rather than overwriting its way down to one.
          onAppend={(image) =>
            edit((current) => ({
              ...current,
              doc: {
                ...current.doc,
                gallery: [...current.doc.gallery, image],
              },
            }))
          }
          disabled={busy}
        />
      </SectionCard>

      {/* ---------------------------- content ----------------------------- */}
      <SectionCard
        icon={<Languages className="size-3.5" />}
        title={ui.projectContent}
      >
        <LocalizedEditor
          doc={doc}
          active={activeLocale}
          onActiveChange={setActiveLocale}
          onChange={setLocalized}
          disabled={busy}
        />
      </SectionCard>

      {error && error !== ui.projectNotFound && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {error}
        </Callout>
      )}

      {/*
       * The action bar sticks to the bottom of the viewport.
       *
       * This form is six panels tall. Without this, saving means scrolling
       * past everything you just wrote to find the button — and the delete
       * flow is down there with it, which is the wrong pair of things to be
       * hunting for at speed.
       */}
      <div className="sticky bottom-3 flex flex-wrap items-center gap-2 rounded-lg border border-rule bg-surface/95 px-3 py-2.5 backdrop-blur-sm">
        <Button
          type="submit"
          variant="primary"
          disabled={busy}
          busy={busy}
          icon={<Save className="size-4" />}
        >
          {busy ? ui.saving : creating ? ui.projectCreate : ui.projectSave}
        </Button>

        {savedOnce && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-[0.76rem]",
              refresh === "delayed"
                ? "text-petrol/65"
                : "text-[#15803d] dark:text-[#6ee7a0]",
            )}
          >
            <Check className="size-3.5 shrink-0" />
            {/* Whether the site has it yet is a different fact from whether
                it saved, and conflating them is how a broker ends up
                refreshing the homepage in confusion. */}
            {refresh === "delayed"
              ? ui.siteRefreshFailed
              : `${ui.saved} · ${ui.siteRefreshed}`}
          </span>
        )}

        {!creating && (
          <div className="ml-auto">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[0.74rem] text-petrol/70">
                  {ui.deleteConfirm}
                </span>
                <Button
                  size="sm"
                  variant="dangerSolid"
                  onClick={() => void onDelete()}
                  disabled={busy}
                  busy={busy}
                >
                  {ui.deleteYes}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  {ui.cancel}
                </Button>
              </div>
            ) : (
              <Button
                variant="danger"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
                icon={<Trash2 className="size-3.5" />}
              >
                {ui.deleteProject}
              </Button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

function BackLink() {
  return (
    <ButtonLink
      size="sm"
      variant="ghost"
      href="/admin/projects"
      icon={<ArrowLeft className="size-3.5" />}
    >
      {ui.back}
    </ButtonLink>
  );
}
