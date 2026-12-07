import createClient, { type ClientOptions } from "openapi-fetch";
import type { components, operations, paths } from "./schema";

export type { components, operations, paths };

export type CookalongApiClient = ReturnType<typeof createCookalongClient>;

export function createCookalongClient(options: ClientOptions = {}) {
  return createClient<paths>({
    baseUrl: "/api",
    credentials: "include",
    fetch: (...args) => globalThis.fetch(...args),
    ...options,
  });
}
