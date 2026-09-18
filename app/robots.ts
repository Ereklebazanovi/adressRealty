import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/**
 * robots.txt.
 *
 * Two jobs. The smaller one is pointing crawlers at the sitemap, which is how
 * a site with no inbound links gets read at all.
 *
 * The larger one is keeping the panel out of the index. `/admin` already
 * carries `robots: { index: false }` in its own layout, but that tag is only
 * read by a crawler that has already fetched the page — and the panel is a
 * client-rendered shell, so what a crawler stores is a blank document under
 * the client's domain. Saying it here means the request is not made.
 *
 * `/api` is listed for a different reason: `/api/leads` answers POST only and
 * would return 405 to a crawler, but it costs a function invocation to say
 * so. There is nothing there to index either way.
 *
 * Nothing here is a security control. The security controls are
 * `firestore.rules` and `verifyAdmin` — a `Disallow` line is a request that a
 * well-behaved crawler honours and anyone else ignores.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api"],
    },
    sitemap: `${site.url}/sitemap.xml`,
    // The canonical hostname, for the crawlers that read it — Yandex among
    // them, which matters for the Russian-language half of this audience.
    host: site.url,
  };
}
