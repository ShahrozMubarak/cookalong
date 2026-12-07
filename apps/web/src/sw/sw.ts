import { defaultCache } from "@serwist/next/worker";
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface Window extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

interface SwWorkerScope {
  skipWaiting: () => Promise<void>;
  addEventListener: (
    type: "message",
    listener: (event: { data?: { type?: string } }) => void,
  ) => void;
}

const swWorker = self as unknown as SwWorkerScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: defaultCache,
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
