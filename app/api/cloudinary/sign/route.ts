import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { UPLOAD_FOLDER, type UploadTicket } from "@/lib/cloudinary";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { verifyAdmin } from "@/lib/firebase/verify-admin";

/**
 * POST /api/cloudinary/sign — a one-shot ticket for a direct browser upload.
 *
 * The file itself never touches this server. The browser asks for a
 * signature, then posts the image straight to Cloudinary — so a 9MB master
 * does not travel through a serverless function with a body-size limit and a
 * timeout, and the upload stays fast on a hotel wifi in Batumi.
 *
 * ## Why signed, not an unsigned preset
 *
 * An unsigned preset is a public string: anyone who reads it out of the
 * browser bundle can upload to the client's account, and there is no reliable
 * way to lock one to an origin. A signature cannot be reused for another file
 * and can only be obtained by a signed-in broker, which is exactly the rule
 * the rest of the panel already runs on. The API secret stays on the server
 * and is never sent to the browser.
 *
 * So: no upload preset to create, and nothing public to abuse.
 */

export const dynamic = "force-dynamic";

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/**
 * Cloudinary's signature: the signed parameters, sorted by key, joined as
 * `k=v` pairs with `&`, with the API secret appended, hashed with SHA-1.
 *
 * Every parameter signed here must also be sent with the upload, and every
 * parameter sent must be signed — Cloudinary rejects a mismatch. Keeping the
 * set to `folder` and `timestamp` keeps that contract small enough to hold in
 * one's head, and `timestamp` is what makes the ticket short-lived.
 */
function sign(params: Record<string, string | number>, secret: string) {
  const canonical = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return createHash("sha1").update(canonical + secret).digest("hex");
}

export async function POST(request: NextRequest) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!isFirebaseConfigured) {
    return json({ ok: false, error: "Firebase is not configured." }, 503);
  }

  try {
    // Authenticate before saying anything about the configuration. A stranger
    // has no business learning whether uploads are set up here, and the only
    // person who needs to know is the broker whose upload just failed.
    const admin = await verifyAdmin(request);
    if (!admin.ok) {
      return json({ ok: false, error: admin.error }, admin.status);
    }

    if (!cloudName || !apiKey || !apiSecret) {
      // Named out loud rather than failing vaguely: a deployment missing one
      // of three variables is the likeliest reason uploads stop working.
      console.error(
        "[cloudinary] not configured — missing: " +
          [
            !cloudName && "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
            !apiKey && "CLOUDINARY_API_KEY",
            !apiSecret && "CLOUDINARY_API_SECRET",
          ]
            .filter(Boolean)
            .join(", "),
      );
      return json({ ok: false, error: "Uploads are not configured." }, 503);
    }

    const body = (await request.json().catch(() => null)) as { vip?: unknown } | null;
    const deliveryType = body?.vip === true ? "authenticated" : "upload";
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = sign(
      { folder: UPLOAD_FOLDER, timestamp, type: deliveryType },
      apiSecret,
    );

    const ticket: UploadTicket = {
      cloudName,
      apiKey,
      timestamp,
      signature,
      folder: UPLOAD_FOLDER,
      deliveryType,
    };

    return json({ ok: true, ticket }, 200);
  } catch (error) {
    console.error("[cloudinary] signing failed", {
      error: error instanceof Error ? error.message : error,
    });
    return json({ ok: false, error: "Could not sign the upload." }, 502);
  }
}
