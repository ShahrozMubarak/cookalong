import { createCookalongClient, type CookalongApiClient } from "@cookalong/client";

let browserClient: CookalongApiClient | null = null;

export function getApiClient(): CookalongApiClient {
  if (typeof window === "undefined") {
    const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:3000";
    const baseUrl =
      process.env.NEXT_PUBLIC_API_MODE === "mock"
        ? "http://127.0.0.1:3001/api"
        : target.replace(/\/+$/, "");
    return createCookalongClient({ baseUrl });
  }
  if (!browserClient) {
    const origin =
      window.location?.origin && window.location.origin !== "null"
        ? window.location.origin
        : "http://127.0.0.1:3001";
    browserClient = createCookalongClient({ baseUrl: `${origin}/api` });
  }
  return browserClient;
}
