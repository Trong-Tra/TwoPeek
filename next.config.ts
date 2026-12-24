import type { NextConfig } from "next";

// Static export: out/ can be hosted anywhere. Cache Components and Partial
// Prefetching are not supported with output: 'export' (Next 16 docs).
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
