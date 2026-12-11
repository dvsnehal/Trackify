import type { NextConfig } from "next";

// cacheComponents is off on purpose: every page is per-user health data (docs/DECISIONS.md).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || ".next", // e2e runs its own server (playwright.config.ts)
  devIndicators: false,
  // The proxy sets these (plus the per-request CSP) on every page. This covers the few paths that
  // skip the proxy: static files and icons.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      ],
    }];
  },
  // Panel ruling M8: Timeline moved inside Results.
  async redirects() {
    return [{ source: "/p/:id/timeline", destination: "/p/:id/results/timeline", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
