import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/pdf-worker": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"],
  },
  headers() {
    // These filenames are versioned at every edit. Public delivery avoids
    // another storage service; immutable caching limits repeat video traffic.
    return [{
      source: "/projects/:slug/:file(.+\\.(?:mp4|jpg))",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }];
  },
  experimental: {
    /*
     * What buys the site a branded 404 at all.
     *
     * `app/[locale]/not-found.tsx` was tried first and never rendered, for
     * any URL shape — a `not-found.tsx` is composed with the root layout
     * above it, and this app has two root layouts, one of them behind a
     * dynamic `[locale]` segment. The framework names both of those as the
     * cases `global-not-found` exists for.
     *
     * It is experimental, and that is the trade being made: without it every
     * dead link a broker has circulated lands on an unstyled English page.
     * If a future release drops or renames the flag, the build fails loudly
     * rather than silently serving the stock page — but it is worth checking
     * on each Next.js upgrade. See `app/global-not-found.tsx`.
     */
    globalNotFound: true,
  },
  redirects() {
    return [
      {
        /*
         * Personal selections moved out from under /admin/offers into a
         * section of their own. Brokers were already bookmarking the old
         * screens while testing, and `?contact=` / `?from=` pass straight
         * through. Temporary rather than permanent: a 308 is cached by the
         * browser for good, which would make this path impossible to reuse.
         */
        source: "/admin/offers/selections/:path*",
        destination: "/admin/selections/:path*",
        permanent: false,
      },
    ];
  },
  images: {
    // Next.js 16 blocks every remote host that is not listed here, and
    // `search: ""` rejects query strings so the optimizer cannot be driven
    // with arbitrary parameters.
    remotePatterns: [
      {
        // Where the panel uploads project photographs. The path is narrowed
        // to image delivery, so a URL pointing at some other part of the
        // account is not servable through the optimizer.
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**/image/upload/**",
        search: "",
      },
      {
        // The six imported projects still point here, and the placeholder
        // renders stay valid until each one has real photography.
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
        search: "",
      },
    ],
    // Next.js 16 narrowed the default to [75]; the hero is the one image that
    // earns a higher quality budget.
    qualities: [75, 90],
  },
};

export default nextConfig;
