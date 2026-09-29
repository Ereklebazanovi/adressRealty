import { COLLECTIONS } from "./collections";
import { firebaseConfig, isFirebaseConfigured } from "./config";
import { decodeFields } from "./projects-read";
import {
  DEFAULT_ABOUT_PAGE,
  DEFAULT_HOME_PAGE,
  DEFAULT_VIP_PAGE,
  DEFAULT_WHY_GEORGIA_PAGE,
  parseAboutPage,
  parseHomePage,
  parseVipPage,
  parseWhyGeorgiaPage,
  type AboutPageContent,
  type HomePageContent,
  type PageId,
  type VipPageContent,
  type WhyGeorgiaContent,
} from "../pages";
import { type FileId, type StoredFileMeta } from "../files";

/**
 * Page content and file metadata, read the way the site reads everything
 * public: over REST, unauthenticated, cached for an hour and purged by
 * `/api/revalidate` the moment the panel saves.
 *
 * One tag for both, because they change together - a broker editing the VIP
 * page is the same broker uploading its bank-details sheet - and a page that
 * refreshed its text but still thought there was no PDF would look broken.
 */
export const PAGES_TAG = "site-pages";

const REVALIDATE_SECONDS = 3600;

function documentUrl(path: string, query = "") {
  const { projectId, apiKey } = firebaseConfig();
  return (
    `https://firestore.googleapis.com/v1/projects/${projectId}` +
    `/databases/(default)/documents/${path}?key=${apiKey}${query}`
  );
}

/**
 * One page's words. Never throws and never returns less than a page: a
 * missing document (404, before the first save), a failed read and a
 * malformed field all come back as the repo's copy - see `parseVipPage`.
 */
async function readPage<T>(
  id: PageId,
  parse: (data: unknown) => T,
  fallback: T,
): Promise<T> {
  if (!isFirebaseConfigured) return fallback;
  try {
    const response = await fetch(documentUrl(`${COLLECTIONS.pages}/${id}`), {
      next: { revalidate: REVALIDATE_SECONDS, tags: [PAGES_TAG] },
    });
    if (!response.ok) return fallback;
    const body = (await response.json()) as { fields?: unknown };
    return parse(decodeFields(body.fields));
  } catch {
    return fallback;
  }
}

export function readVipPage(): Promise<VipPageContent> {
  return readPage("vip", parseVipPage, DEFAULT_VIP_PAGE);
}

export function readWhyGeorgiaPage(): Promise<WhyGeorgiaContent> {
  return readPage("why-georgia", parseWhyGeorgiaPage, DEFAULT_WHY_GEORGIA_PAGE);
}

export function readAboutPage(): Promise<AboutPageContent> {
  return readPage("about", parseAboutPage, DEFAULT_ABOUT_PAGE);
}

export function readHomePage(): Promise<HomePageContent> {
  return readPage("home", parseHomePage, DEFAULT_HOME_PAGE);
}

/**
 * Whether a file exists, and its name and size - without its bytes.
 *
 * A field mask, so the page that only needs to know whether to show the
 * download button does not pull up to a megabyte of base64 on every render.
 */
export async function readFileMeta(id: FileId): Promise<StoredFileMeta | null> {
  if (!isFirebaseConfigured) return null;
  try {
    const response = await fetch(
      documentUrl(
        `${COLLECTIONS.files}/${id}`,
        "&mask.fieldPaths=name&mask.fieldPaths=size&mask.fieldPaths=updatedAt",
      ),
      { next: { revalidate: REVALIDATE_SECONDS, tags: [PAGES_TAG] } },
    );
    if (!response.ok) return null;
    const fields = decodeFields(((await response.json()) as { fields?: unknown }).fields);
    const size = typeof fields.size === "number" ? fields.size : 0;
    if (size <= 0) return null;
    return {
      name: typeof fields.name === "string" ? fields.name : "",
      size,
      updatedAt: typeof fields.updatedAt === "string" ? fields.updatedAt : null,
    };
  } catch {
    return null;
  }
}

/**
 * The file's bytes, for `/api/files/[id]`. `null` when there is no file,
 * and a thrown error when Firestore could not be asked - the route answers
 * 404 for the one and 502 for the other.
 */
export async function readFileBytes(
  id: FileId,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!isFirebaseConfigured) return null;
  const response = await fetch(documentUrl(`${COLLECTIONS.files}/${id}`), {
    next: { revalidate: REVALIDATE_SECONDS, tags: [PAGES_TAG] },
  });
  if (response.status === 404 || response.status === 403) return null;
  if (!response.ok) throw new Error(`File read failed with ${response.status}`);
  const fields = decodeFields(((await response.json()) as { fields?: unknown }).fields);
  if (typeof fields.data !== "string" || !fields.data) return null;
  return {
    bytes: Buffer.from(fields.data, "base64"),
    contentType:
      typeof fields.contentType === "string" ? fields.contentType : "application/pdf",
  };
}
