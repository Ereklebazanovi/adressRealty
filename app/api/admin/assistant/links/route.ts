import { verifyAdmin } from "@/lib/firebase/verify-admin";
import { handleGoogleLink } from "@/lib/assistant/google-link-route";

/** A free attachment adapter, separate from inference. The key never crosses
 * this server boundary; fixed developer hosts use the same signed tickets and checked streams. */
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  return handleGoogleLink(request, { verify: verifyAdmin, key: process.env.GOOGLE_DRIVE_API_KEY ?? "" });
}
