import { parseNbgRates, type FxRates } from "./fx";

/**
 * Today's rates from the National Bank of Georgia, for server code.
 *
 * Through `fetch`, cached for an hour like the settings read, so every page
 * still prerenders and the site's ISR window stays one number. NBG changes
 * its rate once a day; an hour of lag against that is nothing.
 *
 * Never throws. `null` means "use the panel's rate" - a slow or changed
 * endpoint must cost the site the live figure, not a page. The timeout is
 * short because this sits on the render path of every page: a lari caption
 * is not worth a hanging build.
 *
 * ## Why every failure is logged
 *
 * The fallback is silent on the page by design, and on 2026-09-25 that is
 * exactly what hid a production failure: a local production build printed
 * NBG's 2.6218, the deployed site printed the panel's 2.75, and nothing said
 * why. NBG sits behind an F5 firewall that can answer a datacenter request
 * with a challenge page instead of JSON, so the log keeps the status, the
 * content type and the start of the body - enough to tell a block from an
 * outage in Vercel's logs without reproducing it.
 */

const NBG_URL = "https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/";

export const FX_TAG = "nbg-rates";

const REVALIDATE_SECONDS = 3600;
const TIMEOUT_MS = 5000;

export async function readNbgRates(): Promise<FxRates | null> {
  try {
    const response = await fetch(NBG_URL, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [FX_TAG] },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    const seen = {
      status: response.status,
      type: response.headers.get("content-type"),
      start: text.slice(0, 160),
    };
    if (!response.ok) {
      console.error("[fx] NBG refused the request", seen);
      return null;
    }

    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      console.error("[fx] NBG answered with something that is not JSON", seen);
      return null;
    }

    const rates = parseNbgRates(body);
    if (!rates) console.error("[fx] NBG's answer had no usable dollar rate", seen);
    return rates;
  } catch (error) {
    console.error("[fx] NBG request failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
