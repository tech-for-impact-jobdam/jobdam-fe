import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Authentication inputs must not appear in development Server Action logs.
  logging: { serverFunctions: false },
  /* config options here */
  experimental: {
    agentFeedback: true,
    serverActions: { bodySizeLimit: "11mb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
