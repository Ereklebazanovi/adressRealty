"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  ExternalLink,
  FileDown,
  Fingerprint,
  Globe,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
  ListChecks,
  Lock,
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
  LOCALIZED_FIELDS,
  blankProjectDoc,
  isValidSlug,
  parseProjectDoc,
  toProject,
  projectProblems,
  slugify,
  type ProjectDoc,
} from "@/lib/projects";
import {
  locales,
  localeMeta,
  sourceLocale,
  pick,
  type Locale,
  type Localized,
} from "@/lib/i18n";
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
  ChoiceRow,
  DOTS,
  EmptyState,
  SectionCard,
  type Tone,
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
import { publicPhotosAreOpen, vipPhotosAreProtected } from "@/lib/cloudinary";
import { MotionField } from "./motion-field";
import { ParkingField } from "./parking-field";
import { PricesHiddenField } from "./prices-hidden-field";
import { LayoutImagesEditor } from "./layout-images-editor";
import { readBoardOnce, type StoredBoard } from "@/lib/firebase/availability-admin";
import { projectWithBoard } from "@/lib/project-board";
import type { AvailabilityUnit } from "@/lib/availability";
import { countsOf } from "@/lib/availability";
import { PROJECT_STEPS, mergeDraftImportedBoard, newProjectProblems, parseLocalProjectDraft, projectFromImportedBoard } from "@/lib/project-onboarding";
import { publishProject } from "@/lib/firebase/project-publish";
import { AvailabilityImport } from "./availability-import";
import { availabilityWorkbook } from "./availability-template";
import { XLSX_MIME } from "@/lib/xlsx";
import { factLabel } from "@/lib/ai-import";
import type { LayoutImage } from "@/lib/data";
import { AvailabilityAdmin, type BoardImportRenderer } from "./availability-admin";
import { copyPicturesFor, picturesOf } from "./photo-access";

/**
 * The project editor — create and update.
 *
 * Numbers and the plan rows are held as strings while being edited and go
 * through `parseProjectDoc` on save, which is the same function the read path
 * uses. So the editor cannot write a document the site would then refuse to
 * understand, and "what is stored" has exactly one definition.
 *
 * Existing projects still save independently of completeness. New projects
 * keep unfinished work locally, because saving a public Firestore document
 * was also publishing it before the office had reviewed it. The guided flow
 * validates the final project and board, then publishes both atomically.
 *
 * One active language runs the whole form: the location box, the apartment
 * names and the texts panel all write into the slot it names. It opens on
 * `sourceLocale` — the language the office actually writes in — and the other
 * four are drafted from it by the translate button rather than typed.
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
 * The six panels, and which of `projectProblems`' fields belong to each.
 *
 * Written down rather than inferred, because it is what makes the form
 * navigable: the strip along the top can say which panel still needs work,
 * and a line in the checklist can take you to the panel that owns it. A field
 * missing from this table simply never lights anything up, which is why the
 * mapping is exhaustive rather than convenient.
 */
const SECTIONS = [
  {
    id: "identity",
    title: ui.projectIdentity,
    fields: ["slug", "name", "developer", "location"],
  },
  {
    id: "facts",
    title: ui.projectFacts,
    fields: ["image", "pricePerSqmUsd", "roi", "floors", "handover"],
  },
  { id: "plans", title: ui.projectPlansHeading, fields: ["plans"] },
  { id: "amenities", title: ui.projectAmenities, fields: ["amenities"] },
  { id: "gallery", title: ui.projectGallery, fields: [] },
  {
    id: "content",
    title: ui.projectContent,
    fields: ["district", "highlight", "about", "imageAlt"],
  },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/** Which panel a checklist line belongs to, so the line can jump to it. */
const SECTION_OF_FIELD = new Map<string, SectionId>(
  SECTIONS.flatMap((section) =>
    section.fields.map((field) => [field, section.id] as [string, SectionId]),
  ),
);

type OpenMap = Record<SectionId, boolean>;

const allSections = (open: boolean) =>
  Object.fromEntries(SECTIONS.map((s) => [s.id, open])) as OpenMap;

/**
 * Which panels start open.
 *
 * A blank form opens on the first one alone: six panels at once is roughly
 * forty controls with nothing filled in, which is the state the form was
 * criticised for. An existing project opens fully, because somebody coming
 * back to one is looking for a particular thing and should be able to see it.
 * Either way the strip at the top moves between them in a click, and the
 * expand control flips the whole lot.
 */
const initialOpen = (creating: boolean): OpenMap =>
  creating ? { ...allSections(false), identity: true } : allSections(true);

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
      handoverYear: "",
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

export function ProjectEditor({ slug, renderBoardImport }: { slug: string | null; renderBoardImport?: BoardImportRenderer }) {
  const router = useRouter();
  const { user } = useAuth();
  const creating = slug === null;

  const [draft, setDraft] = useState<Draft>(blankDraft);
  const { doc, plans, numbers, delivered } = draft;
  const [boardUnits, setBoardUnits] = useState<AvailabilityUnit[]>([]);
  const [importBusy, setImportBusy] = useState(false);
  const [boardFile, setBoardFile] = useState("");
  const [withoutBoard, setWithoutBoard] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [localReady, setLocalReady] = useState(!creating);
  const [localNotice, setLocalNotice] = useState("");
  const [publishConfirmed, setPublishConfirmed] = useState(false);
  const [aiFields, setAiFields] = useState<string[]>([]);
  const published = useRef(false);
  const localKey = user ? `adress-project-draft-v1:${user.uid}` : "";

  // Only accepted rows are persisted, not the original workbook or guesses.
  // A draft is private to this broker on this browser; no public "draft"
  // Firestore documents or temporary public cover pages are created.
  useEffect(() => {
    if (!creating || !localKey) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      try {
        const stored = localStorage.getItem(localKey);
        const restored = stored ? parseLocalProjectDraft(JSON.parse(stored)) : null;
        if (restored) {
          setDraft(restored.draft); setBoardUnits(restored.units); setBoardFile(restored.fileName);
          setGuideStep(restored.step); setWithoutBoard(restored.withoutBoard);
          setAiFields(restored.proposedFields??[]);
          setLocalNotice("მონახაზი აღდგენილია. ის ჯერ გამოქვეყნებული არ არის.");
        }
      } catch { setLocalNotice("ამ მოწყობილობაზე მონახაზის აღდგენა ვერ მოხერხდა."); }
      setLocalReady(true);
    });
    return () => { alive = false; };
  }, [creating, localKey]);

  useEffect(() => {
    if (!creating || !localReady || !localKey || published.current) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(localKey, JSON.stringify({version:1,draft,units:boardUnits,fileName:boardFile,step:guideStep,withoutBoard,proposedFields:aiFields}));
        setLocalNotice("მონახაზი ამ მოწყობილობაზე შენახულია. საიტზე გამოქვეყნებული არ არის.");
      } catch { setLocalNotice("მონახაზი ვერ შეინახა. გვერდს დასრულებამდე ნუ დახურავთ."); }
    }, 200);
    return () => clearTimeout(timer);
  }, [creating, localReady, localKey, draft, boardUnits, boardFile, guideStep, withoutBoard, aiFields]);

  // Opens in the language the broker writes in, not the one visitors land on.
  const [activeLocale, setActiveLocale] = useState<Locale>(sourceLocale);
  /**
   * What the location field suggests. Empty until the read lands, which is
   * the right failure mode: the field is a free-text input either way, so a
   * slow or failed read costs autocomplete and never the ability to save.
   */
  const [locations, setLocations] = useState<LocationOption[]>([]);

  const [loading, setLoading] = useState(!creating);
  const [busy, setBusy] = useState(false);
  const [copying, setCopying] = useState(false);
  /** What the site has now, so a switch not yet saved can say so. */
  const [savedVisibility, setSavedVisibility] = useState<ProjectDoc["visibility"] | null>(null);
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
  const [openSections, setOpenSections] = useState<OpenMap>(() =>
    initialOpen(creating),
  );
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
    Promise.all([readProject(slug), readBoardOnce(slug)])
      .then(([found, board]) => {
        if (!alive) return;
        if (!found) {
          setError(ui.projectNotFound);
          setLoading(false);
          return;
        }
        setDraft(draftOf(projectWithBoard(found, board ? { units: board.units, updatedAt: null } : null)));
        setSavedVisibility(found.visibility);
        setBoardUnits(board?.units ?? []);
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
    setPublishConfirmed(false);
    setSavedOnce(false);
    setRefresh(null);
  };

  function applyProposedFacts(facts: Partial<ProjectDoc>, fields: string[]) {
    edit(current => ({...current,doc:{...current.doc,...facts},numbers:{...current.numbers,
      ...(facts.floors !== undefined ? {floors:String(facts.floors)} : {}),
      ...(facts.handover ? {handoverYear:String(facts.handover.year)} : {}),
    },...(facts.handover !== undefined ? {delivered:facts.handover === null} : {})}));
    setAiFields(previous => [...new Set([...previous,...fields])]);
  }
  function appendProposedDrawing(drawing: LayoutImage) {
    edit(current => ({...current,doc:{...current.doc,layoutImages:[...current.doc.layoutImages,drawing]}}));
    setAiFields(previous => [...new Set([...previous,"layoutImages"])]);
  }

  /**
   * The document as it would be stored, run through the real parser.
   *
   * Everything downstream — the problems banner, the derived figures, the
   * save — reads this rather than the raw form state, so all three agree.
   */
  const parsed = useMemo(
    () =>
      projectWithBoard(parseProjectDoc(doc.slug, {
        ...doc,
        floors: numbers.floors,
        pricePerSqmUsd: numbers.pricePerSqmUsd,
        order: numbers.order,
        handover: delivered
          ? null
          : { year: numbers.handoverYear, quarter: doc.handover?.quarter ?? 4 },
        plans,
      }), boardUnits.length ? { units: boardUnits, updatedAt: null } : null),
    [doc, numbers, delivered, plans, boardUnits],
  );

  const problems = useMemo(() => {
    // Photo access is not a problem here: saving copies the pictures into
    // the access the chosen visibility needs (2026-10-19).
    const found = creating
      ? newProjectProblems(parsed, boardUnits, withoutBoard, delivered ? "" : numbers.handoverYear).filter(p => !(p.field === "image" && parsed.image && (parsed.visibility === "vip" ? !vipPhotosAreProtected(parsed) : !publicPhotosAreOpen(parsed))))
      : projectProblems(parsed);
    if (creating && plans.some(row => !row.boardPlan && (pick(row.name,sourceLocale) || row.areaSqm || row.priceFromUsd) && !(Number(row.areaSqm)>0 && Number(row.priceFromUsd)>0))) {
      found.push({field:"plans",message:"დაწყებულ გეგმარებას ფასი ან ფართი აკლია. შეავსეთ ან წაშალეთ ცარიელი რიგი."});
    }
    return found;
  }, [parsed, creating, boardUnits, withoutBoard, delivered, numbers.handoverYear, plans]);
  const problemFields = useMemo(
    () => new Set(problems.map((problem) => problem.field)),
    [problems],
  );

  /**
   * Per-panel state for the strip and the dots.
   *
   * `open` counts what is still missing; `summary` is the line a shut panel
   * shows instead of its contents, so closing one costs the shape of what is
   * in it and not the knowledge that anything is.
   */
  const sectionState = useMemo(() => {
    const count = (id: SectionId) =>
      problems.filter((problem) => SECTION_OF_FIELD.get(problem.field) === id)
        .length;

    const localeName = localeMeta[activeLocale].label;
    const languagesWritten = locales.filter((locale) =>
      LOCALIZED_FIELDS.every((field) => parsed[field][locale]),
    ).length;

    const summaries: Record<SectionId, string> = {
      // VIP leads the line: it is the one fact about identity that changes
      // who can see the project, so a closed panel must not hide it.
      identity: [
        parsed.visibility === "vip" ? ui.vipBadge : "",
        parsed.name,
        parsed.location[activeLocale],
      ]
        .filter(Boolean)
        .join(" · "),
      facts: [
        parsed.floors ? `${parsed.floors} ${ui.fieldFloors}` : "",
        parsed.pricePerSqmUsd ? `${parsed.pricePerSqmUsd}/m²` : "",
        parsed.roi,
      ]
        .filter(Boolean)
        .join(" · "),
      plans: parsed.plans.length
        ? `${parsed.plans.length} · ${parsed.plans
            .map((plan) => plan.name[activeLocale] || "-")
            .join(", ")}`
        : "",
      amenities: parsed.amenities.length
        ? parsed.amenities.map((a) => amenityLabel(a)).join(" · ")
        : "",
      gallery: parsed.gallery.length ? `${parsed.gallery.length}` : "",
      content: `${languagesWritten}/${locales.length} · ${localeName}`,
    };

    const filled: Record<SectionId, boolean> = {
      identity: Boolean(parsed.name),
      facts: Boolean(parsed.floors || parsed.pricePerSqmUsd),
      plans: parsed.plans.length > 0,
      amenities: parsed.amenities.length > 0,
      gallery: parsed.gallery.length > 0,
      content: languagesWritten > 0,
    };

    return SECTIONS.map((section) => {
      const open = count(section.id);
      return {
        ...section,
        count: open,
        summary: summaries[section.id],
        // Amber for unfinished, green for done, grey for an optional panel
        // nobody has touched — the gallery is allowed to be empty.
        tone: (open > 0
          ? "amber"
          : filled[section.id]
            ? "positive"
            : "neutral") as Tone,
      };
    });
  }, [problems, parsed, activeLocale]);

  /**
   * Open a panel and put it at the top of the screen.
   *
   * The scroll waits a frame: a shut panel has no height, so measuring it
   * before React has painted the expansion lands the page short of it.
   */
  const jumpTo = (id: SectionId) => {
    if (importBusy) return;
    if (creating) setGuideStep(({identity:3,facts:3,plans:1,amenities:4,gallery:2,content:4})[id]);
    setOpenSections((current) => ({ ...current, [id]: true }));
    requestAnimationFrame(() => {
      document
        .getElementById(`section-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  /** Keyed rather than positional: a panel reads its own state by name. */
  const sectionById = useMemo(
    () =>
      Object.fromEntries(
        sectionState.map((section) => [section.id, section]),
      ) as Record<SectionId, (typeof sectionState)[number]>,
    [sectionState],
  );

  const allOpen = SECTIONS.every((section) => openSections[section.id]);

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
    if (!user || busy || importBusy) return;
    if (creating && (guideStep !== 5 || problems.length || !publishConfirmed)) {
      setGuideStep(5); setChecklistOpen(true);
      setError("გამოქვეყნებამდე შეავსეთ დარჩენილი საკითხები და დაადასტურეთ შემოწმება.");
      return;
    }

    if (!isValidSlug(parsed.slug)) {
      setError(ui.fieldSlugInvalid);
      return;
    }

    setBusy(true);
    setError(null);
    setSlugTaken(false);
    let toSave = parsed;
    // Switching between public and VIP copies every picture into the access
    // the new visibility needs, then saves those copies. The editor used to
    // stop here and ask for every photo, drawing and plan picture to be
    // uploaded again by hand (the user, 2026-10-19). Originals are kept.
    if (parsed.visibility === "vip" ? !vipPhotosAreProtected(parsed) : !publicPhotosAreOpen(parsed)) {
      try {
        setCopying(true);
        const photos = await copyPicturesFor(user, parsed.visibility, picturesOf(parsed));
        const swap = (url: string) => photos[url] ?? url;
        toSave = { ...parsed, image: swap(parsed.image), gallery: parsed.gallery.map(g => ({ ...g, src: swap(g.src) })),
          plans: parsed.plans.map(p => ({ ...p, planImage: swap(p.planImage) })), layoutImages: parsed.layoutImages.map(d => ({ ...d, image: swap(d.image) })) };
        setDraft(current => ({ ...current, plans: current.plans.map(p => ({ ...p, planImage: swap(p.planImage) })),
          doc: { ...current.doc, image: swap(current.doc.image), gallery: current.doc.gallery.map(g => ({ ...g, src: swap(g.src) })), layoutImages: current.doc.layoutImages.map(d => ({ ...d, image: swap(d.image) })) } }));
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : ui.projectSaveError);
        setBusy(false);
        return;
      } finally { setCopying(false); }
      if (toSave.visibility === "vip" ? !vipPhotosAreProtected(toSave) : !publicPhotosAreOpen(toSave)) {
        setError(toSave.visibility === "vip" ? ui.vipMediaRequired : ui.publicMediaRequired);
        setBusy(false);
        return;
      }
    }
    try {
      // Only on create: an update writes to the id it already owns, and the
      // field is locked, so there is nothing to collide with.
      if (creating && (await slugExists(parsed.slug))) {
        setSlugTaken(true);
        setError(ui.fieldSlugTaken);
        setBusy(false);
        return;
      }

      if (creating) await publishProject(toSave, boardUnits, boardFile, user.uid);
      else await saveProject(toSave, user.uid);
      setSavedOnce(true);
      setSavedVisibility(toSave.visibility);
      // They have just tried to put this live, so what is still open stops
      // being noise and becomes the answer to "why is it not on the site".
      if (problems.length > 0) setChecklistOpen(true);
      // The site is prerendered, so a save alone is not visible yet.
      setRefresh(await refreshSite(user));

      if (creating) {
        published.current = true;
        try { localStorage.removeItem(localKey); } catch { /* Publication succeeded even if local storage is unavailable. */ }
        // Land on the project's own URL, so a reload reopens what was created
        // rather than a second blank form.
        router.replace(`/admin/projects/${parsed.slug}`);
        return;
      }
    } catch (failure) {
      setError(creating && failure instanceof Error ? failure.message : ui.projectSaveError);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (creating || busy || importBusy) return;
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

  if (loading || !localReady) return <EmptyState text={ui.loading} />;

  if (error === ui.projectNotFound) {
    return (
      <div className="flex flex-col gap-3">
        <BackLink disabled={importBusy} />
        <EmptyState text={ui.projectNotFound} />
      </div>
    );
  }

  const ready = problems.length === 0;
  const preview = toProject(parsed);
  const boardCounts = countsOf(boardUnits);
  const goToStep = (step: number) => {
    if (importBusy) return;
    setGuideStep(step); setOpenSections(allSections(true));
    if (step === 5) setChecklistOpen(true);
    requestAnimationFrame(() => document.getElementById("project-guide")?.scrollIntoView({block:"start"}));
  };
  function boardChanged(board: StoredBoard | null) {
    setBoardUnits(board?.units ?? []);
    if (board) edit(current => {
      const latest = projectWithBoard(parseProjectDoc(current.doc.slug,{...current.doc,plans:current.plans}),{units:board.units,updatedAt:null});
      return {...current,plans:planDraftsOf(latest.plans)};
    });
    else if(slug) void readProject(slug).then(saved=>{if(saved)edit(current=>({...current,plans:planDraftsOf(saved.plans.map(plan=>({...plan,boardPlan:undefined})))}));});
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <BackLink disabled={importBusy} />
          <span className="h-4 w-px bg-rule" />
          <h1 className="truncate text-[1.05rem] leading-tight font-semibold tracking-tight text-petrol">
            {creating ? ui.projectNew : doc.name || doc.slug}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* The switch, not just a badge, at the top of an existing project:
              it sat in a section mid-form and the user could not find it
              (2026-10-19). The guide keeps its own on step one. */}
          {creating ? doc.visibility === "vip" && (
            <Badge tone="purple" dot title={ui.vipBadgeTitle}>
              {ui.vipBadge}
            </Badge>
          ) : (
            <div role="group" aria-label={ui.fieldVisibility} className="flex rounded-md border border-rule p-0.5">
              {([["public", ui.visibilityPublic, Globe], ["vip", ui.visibilityVip, Lock]] as const).map(([value, label, Icon]) => (
                <button key={value} type="button" onClick={() => patch({ visibility: value })} disabled={busy || importBusy} aria-pressed={doc.visibility === value}
                  className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[0.78rem] transition-colors disabled:opacity-55",
                    doc.visibility === value ? (value === "vip" ? "bg-brand-600/12 font-medium text-brand-700" : "bg-petrol/8 font-medium text-petrol") : "text-petrol/75 hover:text-petrol")}>
                  <Icon className="size-3.5" />{label}
                </button>
              ))}
            </div>
          )}
          <Badge tone={ready ? "positive" : "neutral"} dot>
            {ready ? ui.publishable : ui.notPublishable}
          </Badge>
          {/* Only once the project exists and would actually render: the site
              holds back an unpublishable one, so the link would 404. */}
          {!creating && ready && doc.visibility === "public" && (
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

      {!creating && savedVisibility && doc.visibility !== savedVisibility && (
        <Callout tone="info">
          {doc.visibility === "vip"
            ? "პროექტი VIP გახდება: საჯარო საიტზე აღარ გამოჩნდება, მხოლოდ VIP ბმულებით. ფოტოების დაცული ასლები შენახვისას ავტომატურად გაკეთდება. დააჭირეთ „შენახვას“."
            : "პროექტი საჯარო გახდება და ყველასთვის გამოჩნდება საიტზე. ფოტოები შენახვისას ავტომატურად გადავა. დააჭირეთ „შენახვას“."}
        </Callout>
      )}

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
      {creating && <section id="project-guide" className="scroll-mt-16 space-y-3 rounded-lg border border-rule bg-surface-2 p-4">
        <p className="text-xs text-petrol/70">{localNotice}</p>
        <nav aria-label="ახალი პროექტის ნაბიჯები" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PROJECT_STEPS.map((step,index)=><button key={step.title} type="button" disabled={busy || importBusy} aria-current={guideStep===index ? "step" : undefined} onClick={()=>goToStep(index)} className={cn("min-h-12 rounded-md border px-3 py-2 text-left text-xs",guideStep===index ? "border-brand-600 bg-brand-600/10 text-brand-700" : "border-rule text-petrol/80")}>{index+1}. {step.title}</button>)}
        </nav>
        <h2 className="text-lg font-semibold text-petrol">{PROJECT_STEPS[guideStep].title}</h2>
        <p className="text-sm leading-relaxed text-petrol/80">{PROJECT_STEPS[guideStep].hint}</p>
        {guideStep===0 && <>
          <ChoiceRow label="პროექტის ხილვადობა">
            <Button disabled={busy || importBusy} onClick={()=>patch({visibility:"public"})} aria-pressed={doc.visibility==="public"}>საჯარო</Button>
            <Button disabled={busy || importBusy} onClick={()=>patch({visibility:"vip"})} aria-pressed={doc.visibility==="vip"}>VIP</Button>
          </ChoiceRow>
          <p className="text-xs text-petrol/70">ფოტოების ატვირთვამდე აირჩიეთ საჯარო ან VIP პროექტი.</p>
          <Button icon={<FileDown className="size-4"/>} disabled={busy || importBusy} onClick={()=>{
            const bytes=availabilityWorkbook(boardUnits,plans.map(plan=>plan.boardPlan || pick(plan.name,sourceLocale)).filter(Boolean));
            const url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:XLSX_MIME}));
            const link=document.createElement("a");link.href=url;link.download="availability-template.xlsx";
            document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
          }}>Excel-ის შაბლონის ჩამოტვირთვა</Button>
          {boardUnits.length>0 && <p className="text-sm text-petrol">მიღებულია {boardUnits.length} ბინა ({boardCounts.available} თავისუფალი, {boardCounts.reserved} დაჯავშნილი, {boardCounts.sold} გაყიდული, {boardCounts.unavailable} მიუწვდომელი). შეგიძლიათ შემდეგ ნაბიჯზე გადასვლა.</p>}
          <AvailabilityImport current={boardUnits} keepAbsentBlocks onBusyChange={setImportBusy} disabled={busy} applyLabel="მონახაზში გამოყენება და გაგრძელება" onApply={async (units,fileName)=> {
            const merged=mergeDraftImportedBoard(boardUnits,units);
            const generated=projectFromImportedBoard(parsed,merged);
            setBoardUnits(merged);setBoardFile(fileName);setWithoutBoard(false);
            // Older local drafts may contain confirmed facts. Highest
            // apartment floor is only an initial suggestion when none exists.
            edit(current=>({...current,plans:planDraftsOf(generated.plans),numbers:{...current.numbers,floors:aiFields.includes("floors") ? current.numbers.floors : String(generated.floors),pricePerSqmUsd:generated.pricePerSqmUsd ? String(generated.pricePerSqmUsd) : ""}}));
            setGuideStep(1);setOpenSections(allSections(true));
            // This review advances its own accepted draft while the other
            // navigation controls remain locked until the reader finishes.
            requestAnimationFrame(()=>document.getElementById("project-guide")?.scrollIntoView({block:"start"}));
          }}/>
          {!boardUnits.length && <Button disabled={busy || importBusy} onClick={()=>{setWithoutBoard(true);goToStep(1);}}>ცხრილი ჯერ არ მაქვს, ხელით გავაგრძელებ</Button>}
        </>}
        {guideStep===5 && <>
          <p className="text-sm text-petrol">{parsed.name || "პროექტის სახელი შესავსებია"} · {pick(parsed.location,sourceLocale)} · {parsed.visibility==="vip" ? "VIP" : "საჯარო"}</p>
          <p className="text-sm text-petrol/80">{boardUnits.length ? `${boardUnits.length} ბინა · ${boardCounts.available} თავისუფალი · ${boardCounts.reserved} დაჯავშნილი · ${boardCounts.sold} გაყიდული · ${boardCounts.unavailable} მიუწვდომელი` : "ბინების დეტალური ცხრილის გარეშე"}</p>
          <p className="text-sm text-petrol/80">{preview.priceUsd ? `$${preview.priceUsd.toLocaleString()}-დან` : "ფასი მოთხოვნით"} · {preview.minAreaSqm || "-"} მ²-დან · {parsed.plans.length} გეგმარება · {parsed.gallery.length} დამატებითი ფოტო</p>
          <p className="text-xs text-petrol/70">სურათების სახელები ფართით ავტომატურად არ დავაკავშირეთ. დარწმუნდით, რომ თითოეული ნახაზი სწორ გეგმარებას ეკუთვნის. მანქანური თარგმანებიც გადაამოწმეთ.</p>
          <label className="flex items-start gap-3 text-sm leading-relaxed text-petrol"><input type="checkbox" checked={publishConfirmed} onChange={event=>setPublishConfirmed(event.target.checked)} disabled={busy || importBusy}/>გადავამოწმე ფასები, სტატუსები, ფოტოები, მდებარეობა და დასრულების ვადა. პროექტი მზადაა გამოსაქვეყნებლად.</label>
        </>}
      </section>}

      {aiFields.length>0 && <Callout>ფაილებიდან მიღებული შემოთავაზებები: {aiFields.map(field=>field==="layoutImages" ? "ნახაზები" : factLabel(field)).join(", ")}. ფორმაში გადაამოწმეთ; {creating ? "გამოქვეყნებას" : "პროექტის შენახვას"} მხოლოდ დასრულების შემდეგ დააჭირეთ.</Callout>}
      {!creating && <AvailabilityAdmin slug={slug} onImportBusyChange={setImportBusy} onChanged={boardChanged} onFacts={applyProposedFacts} onDrawing={appendProposedDrawing} vip={doc.visibility==="vip"} renderImport={renderBoardImport}/>}

      {problems.length > 0 && (!creating || guideStep===5) && (
        <div className="rounded-md border border-rule bg-surface-2 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-semibold text-petrol/80">
              <ListChecks className="size-3.5 shrink-0 text-petrol/70" />
              {checklistOpen
                ? ui.checklistHeading
                : ui.checklistCount(problems.length)}
            </p>
            <button
              type="button"
              onClick={() => setChecklistOpen((open) => !open)}
              aria-expanded={checklistOpen}
              className="text-[0.74rem] font-medium text-petrol/70 underline-offset-2 transition-colors hover:text-brand-700 hover:underline"
            >
              {checklistOpen ? ui.checklistHide : ui.checklistShow}
            </button>
          </div>

          {checklistOpen && (
            <>
              <ul className="mt-1.5 flex flex-col gap-0.5">
                {problems.map((problem) => {
                  const section = SECTION_OF_FIELD.get(problem.field);
                  return (
                    <li
                      key={`${problem.field}-${problem.message}`}
                      className="text-[0.76rem] leading-relaxed text-petrol/80"
                    >
                      {/* Every line is a way to the field it is about. A list
                          of thirteen things to fix, on a form six panels
                          tall, is otherwise thirteen things to go and find. */}
                      {section ? (
                        <button
                          type="button"
                          onClick={() => problem.field==="image" && creating ? goToStep(2) : jumpTo(section)}
                          className="text-left underline-offset-2 transition-colors hover:text-brand-700 hover:underline"
                        >
                          · {problem.message}
                        </button>
                      ) : (
                        <button type="button" onClick={()=>creating && goToStep(0)} className="text-left">· {problem.message}</button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 border-t border-rule pt-2 text-[0.72rem] leading-relaxed text-petrol/70">
                {creating ? "მონახაზი შენახულია ამ მოწყობილობაზე. გამოქვეყნება შესაძლებელი იქნება ამ საკითხების შევსების შემდეგ." : ui.checklistNote}
              </p>
            </>
          )}
        </div>
      )}

      {doc.pricesHidden && <Callout tone="info">{ui.pricesHiddenNote}</Callout>}

      {/*
       * The strip that makes six panels navigable.
       *
       * Sticky under whatever bar is actually above it, one chip per section
       * with the dot that says whether it is finished. It is the answer to a
       * form you cannot move around in: the alternative was scrolling past
       * everything you had already written to reach the thing you had not.
       *
       * The offset is responsive because what is above it is not the same on
       * both breakpoints: `MobileBar` in `admin-shell.tsx` is 52px and only
       * renders below `lg`; the desktop sidebar carries no top bar at all, so
       * there is nothing to clear there. A single `top-12` here — sized for
       * a header that no longer exists on desktop and is 4px short of the one
       * on mobile — would either float with a dead gap above it or sit
       * half-hidden under the mobile bar.
       */}
      {!creating && <nav
        aria-label={ui.sectionsNav}
        className="sticky top-13 z-30 flex flex-wrap items-center gap-1 rounded-lg border border-rule bg-surface/95 px-2 py-1.5 backdrop-blur-sm lg:top-0"
      >
        {sectionState.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => jumpTo(section.id)}
            title={
              section.count > 0
                ? `${section.title} · ${ui.checklistCount(section.count)}`
                : section.title
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[0.74rem] font-medium transition-colors",
              openSections[section.id]
                ? "bg-brand-600/10 text-brand-700"
                : "text-petrol/80 hover:bg-surface-2 hover:text-petrol",
            )}
          >
            <span
              className={cn("size-1.5 shrink-0 rounded-full", DOTS[section.tone])}
            />
            {section.title}
          </button>
        ))}

        {!creating && (
          <button
            type="button"
            onClick={() => document.getElementById("availability-board")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="rounded-md bg-brand-600/10 px-2 py-1 text-[0.74rem] font-medium text-brand-700 hover:bg-brand-600/20"
          >
            {ui.actionApartments}
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpenSections(allSections(!allOpen))}
          className="ml-auto rounded-md px-2 py-1 text-[0.72rem] text-petrol/70 transition-colors hover:bg-surface-2 hover:text-petrol"
        >
          {allOpen ? ui.collapseAll : ui.expandAll}
        </button>
      </nav>}

      {/* ---------------------------- identity ---------------------------- */}
      {(!creating || guideStep===3) && <SectionCard
        id="section-identity"
        open={creating || openSections.identity}
        onToggle={() =>
          setOpenSections((c) => ({ ...c, identity: !c.identity }))
        }
        status={sectionById.identity.tone}
        summary={sectionById.identity.summary}
        icon={<Fingerprint className="size-3.5" />}
        title={ui.projectIdentity}
        // The location is written one language at a time, so the switcher has
        // to be reachable from the panel that holds it — the same single piece
        // of state the apartments and the texts panel read.
        aside={
          <LocaleSwitch
            active={activeLocale}
            onChange={setActiveLocale}
            disabled={busy || importBusy}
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
              placeholder="პროექტის სახელი"
              disabled={busy || importBusy}
            />

            <Field
              label={ui.fieldDeveloper}
              value={doc.developer}
              onChange={(value) => patch({ developer: value })}
              placeholder="დეველოპერის სახელი"
              disabled={busy || importBusy}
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
                placeholder="project-name"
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
              disabled={busy || importBusy}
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
              disabled={busy || importBusy}
              invalid={problemFields.has("location")}
            />
            <SelectField
              label={ui.fieldStatus}
              value={doc.status}
              choices={statusChoices}
              onChange={(value) =>
                patch({ status: value as ProjectDoc["status"] })
              }
              disabled={busy || importBusy}
            />
          </div>

          {/*
           * Two labelled answers rather than a checkbox, and the hint under
           * them changes with the answer. A tick box reading "VIP" says what
           * the project is called; this says what happens to it, which is
           * the thing a broker gets wrong - a project ticked VIP by accident
           * simply disappears from the site.
           */}
          <div className="flex flex-col gap-1.5">
            <ChoiceRow label={ui.fieldVisibility}>
              {(
                [
                  ["public", ui.visibilityPublic, Globe],
                  ["vip", ui.visibilityVip, Lock],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => patch({ visibility: value })}
                  disabled={busy || importBusy}
                  aria-pressed={doc.visibility === value}
                  className={cn(
                    "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-[0.8rem] transition-colors disabled:opacity-55",
                    doc.visibility === value
                      ? "bg-petrol/8 font-medium text-petrol"
                      : "text-petrol/80 hover:bg-petrol/5 hover:text-petrol",
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </ChoiceRow>
            <p className="text-[0.73rem] leading-relaxed text-petrol/70">
              {doc.visibility === "vip"
                ? ui.visibilityVipHint
                : ui.visibilityPublicHint}
            </p>
          </div>
        </div>
      </SectionCard>}

      {/* ----------------------------- facts ------------------------------ */}
      {(!creating || guideStep===3) && <SectionCard
        id="section-facts"
        open={creating || openSections.facts}
        onToggle={() => setOpenSections((c) => ({ ...c, facts: !c.facts }))}
        status={sectionById.facts.tone}
        summary={sectionById.facts.summary}
        icon={<Building2 className="size-3.5" />}
        title={ui.projectFacts}
      >
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.fieldFloors}
              hint={creating && boardUnits.length ? "ცხრილში ნაპოვნი უმაღლესი სართული. გადაამოწმეთ შენობის სრული სიმაღლე დეველოპერთან." : undefined}
              value={numbers.floors}
              onChange={(value) => patchNumbers({ floors: value })}
              inputMode="numeric"
              placeholder="34"
              disabled={busy || importBusy}
            />
            <Field
              label={ui.fieldRoi}
              hint={ui.fieldRoiHint}
              value={doc.roi}
              onChange={(value) => patch({ roi: value })}
              placeholder="8-10%"
              disabled={busy || importBusy}
            />
          </div>

          <PricesHiddenField checked={doc.pricesHidden} disabled={busy || importBusy}
            onChange={pricesHidden => patch({ pricesHidden })} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={ui.fieldPricePerSqm}
              hint={creating && boardUnits.length ? "თავისუფალი ბინებიდან გამოთვლილი საწყისი შეთავაზება. შეგიძლიათ ჩაწეროთ დეველოპერის გამოცხადებული კვ.მ ფასი." : ui.fieldPricePerSqmHint}
              value={numbers.pricePerSqmUsd}
              onChange={(value) => patchNumbers({ pricePerSqmUsd: value })}
              inputMode="numeric"
              placeholder="1450"
              disabled={busy || importBusy}
            />
            <Field
              label={ui.fieldMapQuery}
              hint={ui.fieldMapQueryHint}
              value={doc.mapQuery}
              onChange={(value) => patch({ mapQuery: value })}
              placeholder="41.6459, 41.6403"
              disabled={busy || importBusy}
            />
          </div>

          <ParkingField
            // Keyed by slug so switching projects resets the typed figures.
            key={doc.slug}
            parking={doc.parking}
            onChange={(parking) => patch({ parking })}
            disabled={busy || importBusy}
          />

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
                disabled={busy || importBusy}
                // Was a literal hex matching brand-600's light value, which
                // read correctly but did not adapt in dark mode — the one
                // rule the visual-language section of AGENTS.md is strict
                // about outside `components/og/`.
                className="size-3.5 accent-brand-600"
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
                  disabled={busy || importBusy}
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
                  disabled={busy || importBusy}
                />
              </div>
            )}
          </div>


        </div>
      </SectionCard>}

      {/* ----------------------------- plans ------------------------------ */}
      {(!creating || guideStep===1) && <SectionCard
        id="section-plans"
        open={creating || openSections.plans}
        onToggle={() => setOpenSections((c) => ({ ...c, plans: !c.plans }))}
        status={sectionById.plans.tone}
        summary={sectionById.plans.summary}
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
            disabled={busy || importBusy}
          />
        }
      >
        <PlansEditor
          rows={plans}
          vip={doc.visibility === "vip"}
          onChange={(rows) => edit((current) => ({ ...current, plans: rows }))}
          // The same active language as the texts panel below, so a project
          // is translated in one pass rather than in two switchers.
          locale={activeLocale}
          disabled={busy || importBusy}
        />
        <DerivedFromPlans rows={plans} locale={activeLocale} />
        <LayoutImagesEditor
          rows={doc.layoutImages}
          vip={doc.visibility === "vip"}
          onChange={(layoutImages) => patch({ layoutImages })}
          // Against current state, like the gallery: a folder dropped at once
          // appends every drawing rather than overwriting its way to one.
          onAppend={(row) =>
            edit((current) => ({
              ...current,
              doc: { ...current.doc, layoutImages: [...current.doc.layoutImages, row] },
            }))
          }
          disabled={busy || importBusy}
        />
      </SectionCard>}

      {/* --------------------------- amenities ---------------------------- */}
      {(!creating || guideStep===4) && <SectionCard
        id="section-amenities"
        open={creating || openSections.amenities}
        onToggle={() =>
          setOpenSections((c) => ({ ...c, amenities: !c.amenities }))
        }
        status={sectionById.amenities.tone}
        summary={sectionById.amenities.summary}
        icon={<Sparkles className="size-3.5" />}
        title={ui.projectAmenities}
      >
        <ChipToggles
          label={ui.projectAmenities}
          options={amenityChoices}
          selected={doc.amenities}
          onToggle={toggleAmenity}
          disabled={busy || importBusy}
        />
        <p className="mt-3 text-[0.74rem] leading-relaxed text-petrol/70">
          {ui.amenityOrderNote}{" "}
          <span className="text-petrol/80">
            {doc.amenities.length
              ? doc.amenities.map((a) => amenityLabel(a)).join(" · ")
              : ui.amenityNone}
          </span>
        </p>
      </SectionCard>}

      {/* ---------------------------- gallery ----------------------------- */}
      {(!creating || guideStep===2) && <SectionCard
        id="section-gallery"
        open={creating || openSections.gallery}
        onToggle={() => setOpenSections((c) => ({ ...c, gallery: !c.gallery }))}
        status={sectionById.gallery.tone}
        summary={sectionById.gallery.summary}
        icon={<ImageIcon className="size-3.5" />}
        title={ui.projectGallery}
      >
          <ImageUpload
            label={ui.fieldImage}
            vip={doc.visibility === "vip"}
            value={doc.image}
            aspect="wide"
            disabled={busy || importBusy}
            onUploaded={(image) => patch({ image: image.url })}
            onClear={() => patch({ image: "" })}
          />
        <GalleryEditor
          rows={doc.gallery}
          vip={doc.visibility === "vip"}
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
          disabled={busy || importBusy}
        />
        <MotionField
          motion={doc.motion}
          vip={doc.visibility === "vip"}
          onChange={(motion) => patch({ motion })}
          disabled={busy || importBusy}
        />
      </SectionCard>}

      {/* ---------------------------- content ----------------------------- */}
      {(!creating || guideStep===4) && <SectionCard
        id="section-content"
        open={creating || openSections.content}
        onToggle={() => setOpenSections((c) => ({ ...c, content: !c.content }))}
        status={sectionById.content.tone}
        summary={sectionById.content.summary}
        icon={<Languages className="size-3.5" />}
        title={ui.projectContent}
      >
        <LocalizedEditor
          doc={doc}
          active={activeLocale}
          onActiveChange={setActiveLocale}
          onChange={setLocalized}
          disabled={busy || importBusy}
        />
      </SectionCard>}

      {/*
       * The action bar sticks to the bottom of the viewport.
       *
       * This form is six panels tall. Without this, saving means scrolling
       * past everything you just wrote to find the button — and the delete
       * flow is down there with it, which is the wrong pair of things to be
       * hunting for at speed.
       */}
      <div className="sticky bottom-3 flex flex-wrap items-center gap-2 rounded-lg border border-rule bg-surface/95 px-3 py-2.5 backdrop-blur-sm">
        {/* A failed save used to report above this bar, below the last panel;
            while editing higher panels that message was outside the viewport. */}
        {error && error !== ui.projectNotFound && (
          <div className="w-full" role="alert">
            <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
              {error}
            </Callout>
          </div>
        )}
        {creating && <>
          <Button disabled={busy || importBusy || guideStep===0} onClick={()=>goToStep(guideStep-1)}>უკან</Button>
          {guideStep<5 && <Button variant="primary" disabled={busy || importBusy || (guideStep===0 && !boardUnits.length && !withoutBoard)} onClick={()=>goToStep(guideStep+1)}>შემდეგი: {PROJECT_STEPS[guideStep+1].title}</Button>}
        </>}
        {(!creating || guideStep===5) && <Button
          type="submit"
          variant="primary"
          disabled={busy || importBusy || (creating && (!ready || !publishConfirmed))}
          busy={busy}
          icon={<Save className="size-4" />}
        >
          {copying ? (doc.visibility === "vip" ? "ფოტოები VIP-ისთვის მზადდება..." : "ფოტოები საჯაროსთვის მზადდება...") : busy ? ui.saving : creating ? (doc.visibility==="vip" ? "VIP კოლექციაში გამოქვეყნება" : "საიტზე გამოქვეყნება") : ui.projectSave}
        </Button>}

        {savedOnce && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-[0.76rem]",
              refresh === "delayed"
                ? "text-petrol/80"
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
                  disabled={busy || importBusy}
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
                disabled={busy || importBusy}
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

function BackLink({disabled=false}:{disabled?:boolean}) {
  if(disabled)return <Button size="sm" variant="ghost" disabled icon={<ArrowLeft className="size-3.5" />}>{ui.back}</Button>;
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
