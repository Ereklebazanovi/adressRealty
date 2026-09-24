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
    if (!response.ok) return null;
    return parseNbgRates(await response.json());
  } catch {
    return null;
  }
}
