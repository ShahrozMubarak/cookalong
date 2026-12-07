import type { NextConfig } from "next";

const apiTarget = (process.env.API_PROXY_TARGET ?? "http://127.0.0.1:3000").replace(/\/+$/, "");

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

export default nextConfig;
