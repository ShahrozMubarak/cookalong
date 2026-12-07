import { defaultCache } from "@serwist/next/worker";
import { Serwist, StaleWhileRevalidate, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";
import {
  createRangeResponse,
  OFFLINE_API_CACHE,
  OFFLINE_MEDIA_CACHE,
  OFFLINE_PAGES_CACHE,
} from "@/lib/offline/range";

declare global {
  interface Window extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

interface SwWorkerScope {
  skipWaiting: () => Promise<void>;
  addEventListener: ((
    type: "message",
    listener: (event: { data?: { type?: string } }) => void,
  ) => void) &
    ((
      type: "fetch",
      listener: (event: {
        request: Request;
        respondWith: (r: Promise<Response> | Response) => void;
      }) => void,
    ) => void);
}

const swWorker = self as unknown as SwWorkerScope;

/**
 * Intercepts HTTP Range requests for downloaded offline audio/media BEFORE Serwist's
 * default handler so Safari/iOS & Chrome receive proper `206 Partial Content` responses,
 * and falls back to cached `/cook/*` and `/downloads` pages when navigating offline.
 */
swWorker.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 1. Offline Range-capable media handler (audio clips, SFX, step images)
  if (
    request.headers.has("range") ||
    url.pathname.startsWith("/fixtures/") ||
    request.destination === "audio"
  ) {
    event.respondWith(
      (async () => {
        const mediaCache = await caches.open(OFFLINE_MEDIA_CACHE);
        const cached =
          (await mediaCache.match(request.url)) ?? (await mediaCache.match(url.pathname));
        if (cached) {
          return createRangeResponse(cached, request.headers.get("range"));
        }
        return fetch(request);
      })(),
    );
    return;
  }

  // 2. Offline cooking & downloads page fallback before hitting generic /offline
  if (
    request.mode === "navigate" &&
    (url.pathname.startsWith("/cook/") || url.pathname === "/downloads")
  ) {
    event.respondWith(
      (async () => {
        const pagesCache = await caches.open(OFFLINE_PAGES_CACHE);
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok && !networkRes.redirected) {
            const html = await networkRes.clone().text().catch(() => null);
            if (html !== null) {
              await pagesCache
                .put(
                  url.pathname,
                  new Response(html, {
                    status: 200,
                    headers: { "Content-Type": "text/html; charset=utf-8" },
                  }),
                )
                .catch(() => undefined);
            }
          }
          return networkRes;
        } catch {
          const exact = await pagesCache.match(request.url, { ignoreVary: true });
          if (exact) return exact;
          const byPath = await pagesCache.match(url.pathname, { ignoreVary: true });
          if (byPath) return byPath;
          const offlineFallback = await caches.match("/offline");
          return offlineFallback ?? new Response("Offline", { status: 503 });
        }
      })(),
    );
  }
});

// Wrap every @serwist/next defaultCache matcher so non-whitelisted /api/ routes
// never get intercepted or cached by Service Worker (allows page-level routing & avoids auth leaks).
const safeDefaultCache = defaultCache.map((entry) => {
  const orig = entry.matcher;
  return {
    ...entry,
    matcher: ((ctx: {
      request: Request;
      sameOrigin: boolean;
      url: URL;
      event: Event;
    }) => {
      if (ctx.sameOrigin && ctx.url.pathname.startsWith("/api/")) {
        return false;
      }
      if (typeof orig === "function") {
        return (orig as (arg: typeof ctx) => boolean)(ctx);
      }
      if (orig instanceof RegExp) {
        return orig.test(ctx.url.pathname) || orig.test(ctx.url.href);
      }
      return false;
    }) as typeof orig,
  };
});

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      matcher: ({ url, sameOrigin }) =>
        sameOrigin &&
        (/^\/api\/v1\/recipes\/[^/]+$/.test(url.pathname) ||
          url.pathname.startsWith("/api/v1/explore")),
      handler: new StaleWhileRevalidate({
        cacheName: OFFLINE_API_CACHE,
      }),
    },
    ...safeDefaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

swWorker.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    void swWorker.skipWaiting();
  }
});

serwist.addEventListeners();
