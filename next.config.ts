import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
