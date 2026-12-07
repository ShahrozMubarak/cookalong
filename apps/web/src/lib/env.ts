import { z } from "zod";

const clientEnvSchema = z.object({
  NEXT_PUBLIC_API_MODE: z.enum(["mock", "live"]).default("mock"),
  NEXT_PUBLIC_APP_ORIGIN: z.string().url().default("http://127.0.0.1:3001"),
});

const serverEnvSchema = z.object({
  API_PROXY_TARGET: z.string().url().default("http://127.0.0.1:3000"),
});

export function getClientEnv() {
  return clientEnvSchema.parse({
    NEXT_PUBLIC_API_MODE: process.env.NEXT_PUBLIC_API_MODE || undefined,
    NEXT_PUBLIC_APP_ORIGIN: process.env.NEXT_PUBLIC_APP_ORIGIN || undefined,
  });
}

export function getServerEnv() {
  return serverEnvSchema.parse({
    API_PROXY_TARGET: process.env.API_PROXY_TARGET || undefined,
  });
}
