import type { NextConfig } from "next";
import "./lib/env";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // The client home lives in /home now. Only the exact routes are
      // redirected: /dashboard/<something> is not a panel route yet, and
      // catching it here would drop an admin sidebar link into the client home.
      { source: "/dashboard", destination: "/home", permanent: false },
      { source: "/inicio", destination: "/home", permanent: false },
    ];
  },
};

export default nextConfig;
