import type { NextRequest } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { verifyAdmin } from "@/lib/firebase/verify-admin";
import {
  isLocale,
  translateBatch,
  type TranslateItem,
} from "@/lib/translate";
import type { Locale } from "@/lib/i18n";

/**
 * POST /api/translate — a first draft of a project in the other four languages.
 *
 * The panel's five texts and its apartment names are written once, in whatever
 * language the broker thinks in, and this fills the rest. What comes back is a
 * draft: see `lib/translate.ts` for what that word is doing there.
 *
 * ## Why this is behind the admin check
 *
 * The upstream service is free and needs no key, so there is no secret here to
 * protect — which is exactly the reason it would be worth abusing. The daily
 * quota is charged against this deployment rather than against whoever calls
 * it, so an open endpoint is a free translation proxy that spends the office's
 * allowance. Same gate as the Cloudinary signature and the revalidation hook,
 * for the same reason: it is something only the office should be able to do.
 */

export const dynamic = "force-dynamic";

/**
 * Enough for a whole project in one press, and not more.
 *
 * Five localized fields plus a realistic number of apartments, each into four
 * languages. The character cap is the one that matters: it is what stops a
 * single request from turning into hundreds of upstream calls.
 */
const MAX_ITEMS = 60;
const MAX_TOTAL_CHARS = 24_000;
const MAX_ITEM_CHARS = 4_000;

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

type Body = {
  source?: unknown;
  targets?: unknown;
  items?: unknown;
};

/** Read the request into the shape `translateBatch` takes, or say why not. */
function parseBody(raw: Body):
  | { ok: true; source: Locale; targets: Locale[]; items: TranslateItem[] }
  | { ok: false; error: string } {
  const { source, targets, items } = raw;

  if (!isLocale(source)) return { ok: false, error: "Unknown source language." };

  if (!Array.isArray(targets)) {
    return { ok: false, error: "No target languages." };
  }
  // The source is dropped rather than rejected: the panel sends the other
  // four, and a client that includes it means "everything else", not an error.
  const wanted = [...new Set(targets.filter(isLocale))].filter(
    (locale) => locale !== source,
  );
  if (wanted.length === 0) return { ok: false, error: "No target languages." };

  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "Nothing to translate." };
  }
  if (items.length > MAX_ITEMS) return { ok: false, error: "Too many fields." };

  const clean: TranslateItem[] = [];
  let total = 0;
  for (const entry of items) {
    if (!entry || typeof entry !== "object") continue;
    const { id, text } = entry as { id?: unknown; text?: unknown };
    if (typeof id !== "string" || typeof text !== "string") continue;

    const trimmed = text.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_ITEM_CHARS) {
      return { ok: false, error: "A field is too long to translate." };
    }

    total += trimmed.length;
    if (total > MAX_TOTAL_CHARS) return { ok: false, error: "Too much text." };

    clean.push({ id, text: trimmed });
  }

  if (clean.length === 0) return { ok: false, error: "Nothing to translate." };

  return { ok: true, source, targets: wanted, items: clean };
}

export async function POST(request: NextRequest) {
  if (!isFirebaseConfigured) {
    return json({ ok: false, error: "Firebase is not configured." }, 503);
  }

  try {
    const admin = await verifyAdmin(request);
    if (!admin.ok) {
      return json({ ok: false, error: admin.error }, admin.status);
    }

    const raw = (await request.json().catch(() => null)) as Body | null;
    if (!raw) return json({ ok: false, error: "Malformed request." }, 400);

    const parsed = parseBody(raw);
    if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

    /*
     * Optional, and absent by default.
     *
     * It raises the upstream daily allowance, and without it the panel still
     * works on the anonymous quota — which is small enough that a long project
     * can exhaust it. Failures are already per-language and non-fatal, so an
     * unset variable degrades to "some languages came back empty" rather than
     * to an error the broker has to decode.
     */
    const email = process.env.MYMEMORY_EMAIL ?? "";

    const results = await translateBatch(
      parsed.items,
      parsed.source,
      parsed.targets,
      email,
    );

    return json({ ok: true, results }, 200);
  } catch (error) {
    console.error("[translate] failed", {
      error: error instanceof Error ? error.message : error,
    });
    return json({ ok: false, error: "Translation failed." }, 502);
  }
}
