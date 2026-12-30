import type { NextConfig } from "next";

// Hosted on Vercel: pages are static, and two server routes run beside them
// (app/api/rpc, app/api/faucet) so devnet keys stay on the server.
const nextConfig: NextConfig = {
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
