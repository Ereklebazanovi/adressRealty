import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Showcase renders are served from Unsplash. Next.js 16 blocks every remote
    // host that is not listed here, and `search: ""` rejects query strings so
    // the optimizer cannot be driven with arbitrary parameters.
    remotePatterns: [
      {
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
