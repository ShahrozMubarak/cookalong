import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const apiTarget = (process.env.API_PROXY_TARGET ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
const swRevision = process.env.NEXT_PUBLIC_SW_REVISION ?? "cookalong-offline-v1";

const withSerwist = withSerwistInit({
  swSrc: "src/sw/sw.ts",
  swDest: "public/sw.js",
  additionalPrecacheEntries: [{ url: "/offline", revision: swRevision }],
  cacheOnNavigation: false,
  reloadOnOnline: false,
  register: false,
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  transpilePackages: ["@cookalong/client", "@cookalong/config", "@cookalong/ui"],
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiTarget}/v1/:path*`,
      },
    ];
  },
};

export default withSerwist(nextConfig);
