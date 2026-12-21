import type { NextConfig } from "next";

const NO_STORE_HEADERS = [
  {
    key: "Cache-Control",
    value: "private, no-store, no-cache, must-revalidate",
  },
];

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/admin",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/admin/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/public/revalidate",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/internal/:path*",
        headers: NO_STORE_HEADERS,
      },
    ];
  },
};

export default nextConfig;
