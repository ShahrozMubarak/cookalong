import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { ScrollTrigger } from "gsap/all";
import { BRAND_NAME } from "@cookalong/config";
import { middleware } from "@/middleware";

vi.hoisted(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? true : true,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

import { mountLanding } from "../../../../landing/src/adapter.js";

function installDomMocks() {
  if (!window.scrollTo) {
    window.scrollTo = vi.fn();
  }
  if (!globalThis.CSS) {
    (globalThis as unknown as { CSS: { escape: (v: string) => string } }).CSS = {
      escape: (v: string) => v.replace(/[^a-zA-Z0-9_-]/g, "\\$&"),
    };
  }
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = class {
      root = null;
      rootMargin = "";
      thresholds = [];
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    };
  }
}

installDomMocks();

describe("Stage 2: Landing adapter lifecycle, routing & middleware", () => {

  it("mounts and destroys 20 times without leaking listeners, ScrollTriggers or DOM", () => {
    const winListeners = new Set<string>();
    const origWinAdd = window.addEventListener.bind(window);
    const origWinRemove = window.removeEventListener.bind(window);
    const wrappedMap = new WeakMap<EventListenerOrEventListenerObject, string>();

    window.addEventListener = ((
      type: string,
      fn: EventListenerOrEventListenerObject,
      opts?: boolean | AddEventListenerOptions,
    ) => {
      const id = `${type}:${Math.random()}`;
      wrappedMap.set(fn, id);
      winListeners.add(id);
      origWinAdd(type, fn, opts);
    }) as typeof window.addEventListener;

    window.removeEventListener = ((
      type: string,
      fn: EventListenerOrEventListenerObject,
      opts?: boolean | EventListenerOptions,
    ) => {
      const id = wrappedMap.get(fn);
      if (id) winListeners.delete(id);
      origWinRemove(type, fn, opts);
    }) as typeof window.removeEventListener;

    const root = document.createElement("div");
    document.body.appendChild(root);

    try {
      for (let i = 0; i < 20; i++) {
        const destroy = mountLanding(root, {
          brandName: BRAND_NAME,
          onNavigate: vi.fn(),
        });
        expect(root.textContent).toContain(BRAND_NAME);
        expect(root.textContent).not.toContain("RecipeVoice");
        destroy();
        expect(root.innerHTML).toBe("");
        expect(ScrollTrigger.getAll()).toHaveLength(0);
      }
      expect(winListeners.size).toBe(0);
    } finally {
      window.addEventListener = origWinAdd;
      window.removeEventListener = origWinRemove;
      root.remove();
    }
  });

  it("wires landing buttons to SPA routes and activates fallback under Save-Data", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const navigated: string[] = [];

    const destroy = mountLanding(root, {
      brandName: BRAND_NAME,
      isAuthed: false,
      saveData: true,
      onNavigate: (href) => navigated.push(href),
    });

    expect(root.classList.contains("no-webgl")).toBe(true);
    const fallback = root.querySelector(".fallback-art") as HTMLElement | null;
    expect(fallback?.hidden).toBe(false);

    const shareLink = [...root.querySelectorAll("a")].find((a) =>
      a.textContent?.includes("Share a recipe"),
    );
    const exploreLink = [...root.querySelectorAll("a")].find((a) =>
      a.textContent?.trim() === "Explore",
    );
    const listenLink = [...root.querySelectorAll("a")].find((a) =>
      a.textContent?.includes("Start listening"),
    );

    shareLink?.click();
    exploreLink?.click();
    listenLink?.click();

    expect(navigated).toEqual(["/studio/recipes/new", "/explore", "/explore"]);

    destroy();
    root.remove();
  });

  it("middleware redirects unauthenticated protected requests with returnTo and allows authenticated ones", () => {
    const guestReq = new NextRequest("http://127.0.0.1:3001/feed?tab=following");
    const guestRes = middleware(guestReq);
    expect(guestRes.status).toBe(307);
    expect(guestRes.headers.get("location")).toContain(
      "/login?returnTo=%2Ffeed%3Ftab%3Dfollowing",
    );

    const authedReq = new NextRequest("http://127.0.0.1:3001/feed", {
      headers: { cookie: "rv_session=mock-cookie-123" },
    });
    const authedRes = middleware(authedReq);
    expect(authedRes.status).toBe(200);
  });
});
