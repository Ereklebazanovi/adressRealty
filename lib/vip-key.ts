import { createHash, createHmac } from "node:crypto";

/**
 * The opaque key a blurred VIP card's photograph is fetched by -
 * `/api/vip-cover/{key}` - in place of the project's slug.
 *
 * The slug cannot be used: it is the project's name ("next-address-batumi"),
 * so putting it in an image URL would print the name the card hides. The key
 * is an HMAC of the slug, so it is stable (the image caches) and cannot be
 * turned back into the slug without the secret.
 *
 * The secret is `UNSUBSCRIBE_SECRET`, shared with unsubscribe links but with
 * a label in front so the two uses can never produce the same value. A local
 * build without it may use a plain hash for preview. Production fails closed:
 * returning null leaves the card's neutral background in place, since a
 * guessable key would reveal which photograph belongs to a guessed slug.
 * The image URL is included so a new upload gets a new cache key; a CDN may
 * then keep the old blurred image for a year without masking the replacement.
 *
 * Server-only: `node:crypto` never ships to the browser, and neither does
 * the secret.
 */
const LABEL = "vip-cover:";
const MIN_SECRET_LENGTH = 16;
let warned = false;

export function vipCoverKey(slug: string, image: string): string | null {
  const secret = process.env.UNSUBSCRIBE_SECRET?.trim() ?? "";
  if (secret.length < MIN_SECRET_LENGTH && process.env.NODE_ENV === "production") {
    if (!warned) {
      console.error("[vip-cover] UNSUBSCRIBE_SECRET is missing or too short; VIP photos are disabled");
      warned = true;
    }
    return null;
  }
  const identity = `${LABEL}${slug}\n${image}`;
  const digest = secret.length >= MIN_SECRET_LENGTH
    ? createHmac("sha256", secret).update(identity).digest("hex")
    : createHash("sha256").update(identity).digest("hex");
  // 96 bits: far beyond guessing, short enough to keep URLs readable.
  return digest.slice(0, 24);
}

export const VIP_COVER_KEY_PATTERN = /^[0-9a-f]{24}$/;
