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
 * The secret is `UNSUBSCRIBE_SECRET`, which production already has, with a
 * label in front so the two uses can never produce the same value. Without
 * it - a local build - the key is a plain hash, which somebody could match
 * against guessed slugs. That is acceptable only because it is local: the
 * projects collection is public-read anyway (see lib/vip.ts), so this key
 * protects the page's HTML from printing names, not the data from a
 * determined reader.
 *
 * Server-only: `node:crypto` never ships to the browser, and neither does
 * the secret.
 */
const LABEL = "vip-cover:";

export function vipCoverKey(slug: string): string {
  const secret = process.env.UNSUBSCRIBE_SECRET?.trim() ?? "";
  const digest = secret
    ? createHmac("sha256", secret).update(LABEL + slug).digest("hex")
    : createHash("sha256").update(LABEL + slug).digest("hex");
  // 96 bits: far beyond guessing, short enough to keep URLs readable.
  return digest.slice(0, 24);
}

export const VIP_COVER_KEY_PATTERN = /^[0-9a-f]{24}$/;
