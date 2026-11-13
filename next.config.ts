import type { NextConfig } from "next";

// cacheComponents is off on purpose: every page is per-user health data (docs/DECISIONS.md).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
