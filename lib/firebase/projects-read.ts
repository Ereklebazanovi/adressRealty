import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { projects as repoProjects } from "../demo-projects";
import { parseProjectDoc, toProject, type ProjectDoc } from "../projects";
import { locationKey } from "../locations";
import type { Project } from "../data";
import { readPrivilegedProjects } from "./projects-privileged";
import { readAvailability } from "./availability-read";
import { projectWithBoard } from "../project-board";
import { visitorProject } from "../project-prices";

/**
 * Reading the showcase for the public, static site.
 *
 * Same route as the settings read, for the same three reasons: it goes
 * through `fetch`, so Next.js caches and revalidates it natively; it keeps
 * the Firestore SDK out of the bundle for 35 prerendered pages; and a
 * public project is public-read under the security rules, so no credentials
 * are involved.
 *
 * A VIP project is not. The rules refuse it to an anonymous caller, and a
 * rule is not a filter: a list that could return one VIP document is refused
 * whole. So the anonymous read is a query that asks for `visibility ==
 * "public"` and nothing else, and VIP comes through `projects-privileged.ts`
 * on the server's own credential.
 */

/** Busted by `/api/revalidate` when a broker saves. */
export const PROJECTS_TAG = "site-projects";

/**
 * The staleness window, and so the site's ISR window.
 *
 * The same hour the settings read uses — the lower of the two would win for
 * the whole route anyway, so a second number here would be decoration. What
 * makes an edit appear sooner is the revalidate call from the panel, not a
 * shorter window.
 */
const REVALIDATE_SECONDS = 3600;

/** Enough for a boutique portfolio several times over. */
const PAGE_SIZE = 100;

/* ------------------------------- decoding -------------------------------- */

/**
 * Firestore's REST value wrappers, unwrapped.
 *
 * Recursive, unlike the settings decoder: a project holds five five-language
 * maps, a plans array whose rows hold another one each, and a gallery.
 * `parseProjectDoc` does the validating — this only has to turn
 * `{stringValue: "x"}` back into `"x"`.
 */
function decodeValue(field: unknown): unknown {
  if (!field || typeof field !== "object") return undefined;
  const f = field as Record<string, unknown>;

  if ("stringValue" in f) return f.stringValue;
  if ("integerValue" in f) return Number(f.integerValue);
  if ("doubleValue" in f) return Number(f.doubleValue);
  if ("booleanValue" in f) return f.booleanValue;
  if ("timestampValue" in f) return f.timestampValue;
  if ("nullValue" in f) return null;
  if ("mapValue" in f) {
    const map = f.mapValue as { fields?: unknown };
    return decodeFields(map?.fields);
  }
  if ("arrayValue" in f) {
    const array = f.arrayValue as { values?: unknown };
    return Array.isArray(array?.values)
      ? array.values.map((entry) => decodeValue(entry))
      : [];
  }
  return undefined;
}

/**
 * Exported for `selections-read.ts`, the other public REST reader of a deep
 * document. One decoder rather than two that drift apart on a value type.
 */
export function decodeFields(fields: unknown): Record<string, unknown> {
  if (!fields || typeof fields !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = decodeValue(value);
  }
  return out;
}

/** The last path segment of `projects/next-address-batumi` is the slug. */
function idOf(name: unknown) {
  return typeof name === "string" ? (name.split("/").pop() ?? "") : "";
}

/* -------------------------------- reading -------------------------------- */

/**
 * The repo's demo projects, for a deployment with no Firebase at all - a
 * local checkout, a preview without its variables. Never for a failed read.
 *
 * A failed read used to fall back here too, back when these six were the
 * portfolio. Since the first real project went live (2026-09-29) they are
 * invented buildings with invented prices, and a Firestore hiccup put them
 * in front of real buyers. A failed read now shows an empty showcase: a
 * visitor who finds nothing asks, one shown a fiction calls about it.
 */
function repoFallback(includeVip: boolean): Project[] {
  return includeVip
    ? repoProjects
    : repoProjects.filter((project) => (project.visibility ?? "public") === "public");
}

/** Matches the step the panel's backfill writes, so the two agree exactly. */
const ORDER_STEP = 10;

/** slug -> the rank the curated repo order implies. */
const repoRank = new Map(
  repoProjects.map((project, index) => [project.slug, (index + 1) * ORDER_STEP]),
);

/** A project with neither a stored order nor a place in the repo sorts last. */
const UNRANKED = 1_000_000;

/**
 * Where a project sits on the grid.
 *
 * A stored `order` always wins — curation is the agency's call. When it is
 * absent, the repo's own array position stands in, and it resolves to exactly
 * the number the panel's backfill would write. That is what makes the switch
 * from `lib/data.ts` to Firestore invisible: the six imported projects keep
 * the curated order on the first deploy, before anyone has clicked anything,
 * and clicking the backfill later changes the stored data without changing
 * the page.
 */
function rankOf(doc: ProjectDoc) {
  if (doc.order > 0) return doc.order;
  return repoRank.get(doc.slug) ?? UNRANKED;
}

/**
 * Every project, in curated order.
 *
 * Sorted in memory rather than with `orderBy('order')`, and that is not a
 * shortcut: a Firestore query that orders by a field **excludes documents
 * missing it**, so one project saved before `order` existed would silently
 * vanish from the site. Sorting here cannot hide anything. At this volume it
 * also costs nothing and needs no composite index.
 *
 * An empty or wholly unfinished collection returns an empty showcase,
 * because that is the truth about the portfolio and the panel is where it
 * gets fixed. So does a failed read - see `repoFallback` for why the demo
 * portfolio no longer stands in.
 */
export async function readProjects(
  {
    /**
     * Skip the data cache and ask Firestore now.
     *
     * For callers where a stale answer is not merely late but wrong. The site
     * can show an hour-old price: it is a catalogue, and the revalidate hook
     * shortens that to seconds when a broker saves. `/admin/offers` cannot —
     * it quotes a figure to a named client in writing, and it links them to a
     * page that has to exist. A project pulled from the portfolio twenty
     * minutes ago must not still be offerable.
     *
     * It also steps around a failure mode this codebase has already been
     * bitten by: the fetch cache persists in `.next/cache` and is restored
     * between deployments, so one empty response cached at the wrong moment
     * outlives the deploy that recorded it. On the public site that shows up
     * as a missing page; on this screen it would be an offer for a building
     * the recipient cannot open.
     */
    fresh = false,
    /**
     * Include the projects kept off the public site - see `Visibility`.
     *
     * Opt-in, so that forgetting it is the safe mistake. Every list a
     * visitor can reach calls this without arguments, and a public page
     * added next year will too; the ones that pass `true` are the places a
     * VIP project is meant to be reached - a selection link, a VIP member's
     * link, and the teasers on /vip. The panel reads with the broker's own
     * session instead (`readAdminPortfolio`).
     *
     * Since VIP closed (2026-09-29) this goes through the read-only service
     * account, because the rules no longer let an anonymous caller read a
     * VIP document at all.
     */
    includeVip = false,
  }: { fresh?: boolean; includeVip?: boolean } = {},
): Promise<Project[]> {
  if (includeVip) {
    try {
      return (await readPrivilegedProjects()).map(visitorProject);
    } catch {
      /*
       * No server credential, or IAM refused it: VIP is unreachable, and the
       * public portfolio is still served below. Never an empty list - that
       * turned every apartment on every selection link into "no longer
       * available", public ones included - and never the repo's demo
       * portfolio, which holds a VIP project of its own.
       */
      console.error("[projects] privileged read unavailable; serving the public portfolio only");
    }
  }
  if (!isFirebaseConfigured) return repoFallback(false).map(visitorProject);

  const { projectId, apiKey } = firebaseConfig();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents:runQuery?key=${apiKey}`;

  let docs: ProjectDoc[];
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: COLLECTIONS.projects }],
          where: {
            fieldFilter: {
              field: { fieldPath: "visibility" },
              op: "EQUAL",
              value: { stringValue: "public" },
            },
          },
          limit: PAGE_SIZE,
        },
      }),
      ...(fresh
        ? { cache: "no-store" as const }
        : { next: { revalidate: REVALIDATE_SECONDS, tags: [PROJECTS_TAG] } }),
    });
    if (!response.ok) return [];

    const body = (await response.json()) as { document?: unknown }[];
    /*
     * An empty collection is an answer, not a failure.
     *
     * This used to fall back to the repo here too, on the reasoning that an
     * empty showcase is a broken site. That was right while `lib/data.ts` was
     * the portfolio and Firestore was the new thing running beside it. It is
     * wrong now that the panel is the source of truth: a deliberately emptied
     * collection would put six buildings back on the site that the agency is
     * not selling, and nothing in the panel would explain why.
     *
     * The list read this replaced had a trap here: Firestore omitted
     * `documents` on an empty collection, and a guard on the missing array
     * put the six demo buildings straight back on the live site. `runQuery`
     * answers an empty result with one entry that carries a `readTime` and
     * no `document` - so the filter below, not a length check, is what
     * decides, and it decides "empty".
     *
     * The response was already checked for `ok`, so a 200 that parses and
     * carries no document is a portfolio with nothing public in it, full
     * stop. A read that *fails* is empty too (`repoFallback`): stale
     * beats broken, and invented beats neither.
     */
    if (!Array.isArray(body)) return [];

    docs = body.filter((entry) => entry.document).map((entry) => {
      const document = entry.document as { name?: unknown; fields?: unknown };
      return parseProjectDoc(idOf(document.name), decodeFields(document.fields));
    });
  } catch {
    return [];
  }

  /*
   * A project with no floor plans has no price and no layouts to show, so it
   * would render as a card full of dashes. Held back rather than published
   * half-finished — the panel calls the same rule "not publishable".
   *
   * The location is checked for the same reason plus one of its own: the
   * site's location filter is assembled from these values, and a project with
   * no name for where it is cannot be found through the control a visitor
   * would use to look for it. A nameless one would also caption as " · " on
   * the card. `locationKey` is empty only when all five languages are, so a
   * project written in Georgian alone still passes.
   */
  const publishable = docs.filter(
    (doc) =>
      doc.plans.length > 0 &&
      doc.name &&
      // The card is a photograph with type under it, and the detail page opens
      // on the same image full-bleed. Without one, `next/image` is handed an
      // empty `src` and throws while the page renders — so a project saved
      // before its photography arrived took the whole catalogue down with it.
      // Held back until it has a face, like a project with no floor plans.
      doc.image &&
      locationKey(doc.location) &&
      doc.visibility === "public",
  );
  /*
   * Same call as the empty collection above: documents exist, none of them is
   * finished, and the truthful showcase is the empty one. The panel says
   * which fields are missing on each; the site is not the place to paper over
   * it with projects from the repo.
   */
  if (publishable.length === 0) return [];

  return Promise.all(publishable
    .sort((a, b) => rankOf(a) - rankOf(b) || a.slug.localeCompare(b.slug))
    .map(async (doc) => {
      try { return visitorProject(toProject(projectWithBoard(doc, await readAvailability(doc.slug, { fresh, strict: true })))); }
      catch { return null; }
    })).then(projects => projects.filter((project): project is Project => project !== null));
}

/** One project by slug, or `null`. Both options carry through — see `readProjects`. */
export async function readProjectBySlug(
  slug: string,
  options?: { fresh?: boolean; includeVip?: boolean },
): Promise<Project | null> {
  const all = await readProjects(options);
  return all.find((project) => project.slug === slug) ?? null;
}
