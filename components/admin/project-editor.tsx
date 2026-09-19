"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  Fingerprint,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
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
  Panel,
  SelectField,
  type Choice,
} from "./controls";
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
 * work to a missing ROI string. It gates being publishable, and the banner
 * says which fields are still open.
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

  if (loading) {
    return <Notice text={ui.loading} />;
  }

  if (error === ui.projectNotFound) {
    return (
      <div>
        <BackLink />
        <Notice text={ui.projectNotFound} />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="max-w-3xl">
      <BackLink />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-[1.6rem] leading-tight font-medium text-petrol sm:text-[2rem]">
          {creating ? ui.projectNew : doc.name || doc.slug}
        </h1>
        <PublishBadge ready={problems.length === 0} />
      </div>

      {problems.length > 0 && (
        <div className="mt-6 rounded-2xl border border-brand-600/30 bg-brand-600/[0.06] px-5 py-4">
          <p className="flex items-center gap-2 text-[0.8rem] font-medium text-brand-700">
            <AlertTriangle className="size-4 shrink-0" />
            {ui.notPublishable}
          </p>
          <ul className="mt-2.5 flex flex-col gap-1">
            {problems.map((problem) => (
              <li
                key={`${problem.field}-${problem.message}`}
                className="text-[0.78rem] leading-relaxed text-petrol/70"
              >
                · {problem.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------------------------- identity ---------------------------- */}
      <Panel
        icon={<Fingerprint className="size-3.5" />}
        title={ui.projectIdentity}
        className="mt-9"
      >
        <div className="flex flex-col gap-5">
          <Field
            label={ui.fieldName}
            hint={ui.fieldNameHint}
            value={doc.name}
            onChange={(value) =>
              // The slug follows the name until it is touched, and only while
              // creating — an existing project's URL must not move underneath it.
              patch(
                creating
                  ? { name: value, slug: slugify(value) }
                  : { name: value },
              )
            }
            placeholder="Next Address Batumi"
            disabled={busy}
          />

          <Field
            label={ui.fieldSlug}
            hint={creating ? ui.fieldSlugHint : ui.fieldSlugLocked}
            value={doc.slug}
            onChange={(value) => {
              patch({ slug: slugify(value) });
              setSlugTaken(false);
            }}
            placeholder="next-address-batumi"
            disabled={busy || !creating}
          />
          {(slugTaken || problemFields.has("slug")) && (
            <p className="-mt-3 text-[0.75rem] text-brand-700">
              {slugTaken ? ui.fieldSlugTaken : ui.fieldSlugInvalid}
            </p>
          )}

          <Field
            label={ui.fieldOrder}
            hint={ui.fieldOrderHint}
            value={numbers.order}
            onChange={(value) => patchNumbers({ order: value })}
            inputMode="numeric"
            placeholder="10"
            disabled={busy}
          />

          <Field
            label={ui.fieldDeveloper}
            value={doc.developer}
            onChange={(value) => patch({ developer: value })}
            placeholder="Orbi Group"
            disabled={busy}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Free text with suggestions, not a list of cities. See
                `components/admin/location-field.tsx`. */}
            <LocationField
              value={doc.location}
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
      </Panel>

      {/* ----------------------------- facts ------------------------------ */}
      <Panel
        icon={<Building2 className="size-3.5" />}
        title={ui.projectFacts}
        className="mt-10"
      >
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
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

          <Field
            label={ui.fieldMapQuery}
            hint={ui.fieldMapQueryHint}
            value={doc.mapQuery}
            onChange={(value) => patch({ mapQuery: value })}
            placeholder="41.6459, 41.6403"
            disabled={busy}
          />

          <Field
            label={ui.fieldPricePerSqm}
            hint={ui.fieldPricePerSqmHint}
            value={numbers.pricePerSqmUsd}
            onChange={(value) => patchNumbers({ pricePerSqmUsd: value })}
            inputMode="numeric"
            placeholder="1450"
            disabled={busy}
          />

          {/* Handover is one field with two shapes — a date, or "delivered". */}
          <div>
            <p className="eyebrow text-[0.625rem] text-petrol/70">
              {ui.fieldHandover}
            </p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2.5 text-[0.82rem] text-petrol/80">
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
                className="size-4 accent-[#a54c2a]"
              />
              {ui.fieldHandoverDelivered}
            </label>

            {!delivered && (
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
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
      </Panel>

      {/* ----------------------------- plans ------------------------------ */}
      <Panel
        icon={<LayoutGrid className="size-3.5" />}
        title={ui.projectPlansHeading}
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
        className="mt-10"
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
      </Panel>

      {/* --------------------------- amenities ---------------------------- */}
      <Panel
        icon={<Sparkles className="size-3.5" />}
        title={ui.projectAmenities}
        className="mt-10"
      >
        <ChipToggles
          label={ui.projectAmenities}
          options={amenityChoices}
          selected={doc.amenities}
          onToggle={toggleAmenity}
          disabled={busy}
        />
        <p className="mt-5 text-[0.74rem] leading-relaxed text-petrol/55">
          {ui.amenityOrderNote}{" "}
          <span className="text-petrol/80">
            {doc.amenities.length
              ? doc.amenities.map((a) => amenityLabel(a)).join(" · ")
              : ui.amenityNone}
          </span>
        </p>
      </Panel>

      {/* ---------------------------- gallery ----------------------------- */}
      <Panel
        icon={<ImageIcon className="size-3.5" />}
        title={ui.projectGallery}
        className="mt-10"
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
      </Panel>

      {/* ---------------------------- content ----------------------------- */}
      <Panel
        icon={<Languages className="size-3.5" />}
        title={ui.projectContent}
        className="mt-10"
      >
        <LocalizedEditor
          doc={doc}
          active={activeLocale}
          onActiveChange={setActiveLocale}
          onChange={setLocalized}
          disabled={busy}
        />
      </Panel>

      <AnimatePresence>
        {error && error !== ui.projectNotFound && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <p className="mt-8 flex items-center gap-2.5 rounded-xl border border-brand-600/30 bg-brand-600/8 px-4 py-3 text-[0.8rem] text-brand-700">
              <AlertTriangle className="size-4 shrink-0" />
              {error}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ----------------------------- actions ---------------------------- */}
      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-rule pt-7">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-brand-600 px-6 py-3 text-[0.84rem] font-medium tracking-[0.02em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Save className="size-4" />
          {busy ? ui.saving : ui.save}
        </button>

        <AnimatePresence>
          {savedOnce && (
            <motion.span
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className={cn(
                "inline-flex items-center gap-2 text-[0.8rem]",
                refresh === "delayed"
                  ? "text-petrol/65"
                  : "text-[#1a6b43] dark:text-[#7fe0b0]",
              )}
            >
              <Check className="size-4 shrink-0" />
              {/* Whether the site has it yet is a different fact from whether
                  it saved, and conflating them is how a broker ends up
                  refreshing the homepage in confusion. */}
              {refresh === "delayed"
                ? ui.siteRefreshFailed
                : `${ui.saved} · ${ui.siteRefreshed}`}
            </motion.span>
          )}
        </AnimatePresence>

        {!creating && (
          <div className="ml-auto">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-[0.76rem] text-petrol/70">
                  {ui.deleteConfirm}
                </span>
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  disabled={busy}
                  className="rounded-lg border border-brand-600/45 bg-brand-600/10 px-3 py-2 text-[0.78rem] text-brand-700 transition-colors hover:bg-brand-600/20 disabled:opacity-50"
                >
                  {ui.deleteYes}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-rule px-3 py-2 text-[0.78rem] text-petrol/70 transition-colors hover:text-petrol"
                >
                  {ui.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl border border-rule px-4 py-3 text-[0.8rem] text-petrol/65 transition-colors duration-300 hover:border-brand-600/40 hover:text-brand-700 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
                {ui.deleteProject}
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/projects"
      className="inline-flex items-center gap-2 text-[0.78rem] tracking-[0.04em] text-petrol/65 transition-colors hover:text-brand-700"
    >
      <ArrowLeft className="size-3.5" />
      {ui.back}
    </Link>
  );
}

function PublishBadge({ ready }: { ready: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[0.75rem] whitespace-nowrap",
        ready
          ? "border-[#0f6b52]/45 bg-[#0f6b52]/12 text-[#0b5641] dark:border-[#4fd6ab]/45 dark:bg-[#4fd6ab]/12 dark:text-[#75e3c2]"
          : "border-rule bg-petrol/[0.04] text-petrol/65",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          ready ? "bg-[#0f6b52] dark:bg-[#4fd6ab]" : "bg-petrol/35",
        )}
      />
      {ready ? ui.publishable : ui.notPublishable}
    </span>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p className="mt-7 rounded-2xl border border-rule bg-surface px-6 py-14 text-center text-[0.85rem] text-petrol/60">
      {text}
    </p>
  );
}
