import { readFileBytes } from "@/lib/firebase/pages-read";
import { DOWNLOAD_NAMES, isFileId } from "@/lib/files";

/**
 * GET /api/files/{id} - a file the office uploaded, as a download.
 *
 * Today only `bank-details`: the PDF a VIP member or a tour guest pays by.
 * Stored base64 in Firestore (see lib/files.ts for why) and turned back into
 * bytes here. Read through the same cache tag as the pages, so a new upload
 * is live the moment the panel's save triggers `/api/revalidate`.
 *
 * `attachment`, not `inline`: on a phone an inline PDF opens in a viewer the
 * visitor then has to find the save button in, and what they want is the
 * file in their banking app.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  if (!isFileId(id)) return new Response(null, { status: 404 });

  try {
    const file = await readFileBytes(id);
    if (!file) return new Response(null, { status: 404 });

    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "content-type": file.contentType,
        "content-disposition": `attachment; filename="${DOWNLOAD_NAMES[id]}"`,
        "cache-control": "public, max-age=300, s-maxage=300",
      },
    });
  } catch (error) {
    console.error("[files] read failed", {
      id,
      error: error instanceof Error ? error.message : error,
    });
    return new Response(null, { status: 502 });
  }
}
