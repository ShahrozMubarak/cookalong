"use client";

import { useEffect } from "react";
import { analyticsClient } from "@/lib/analytics";
import { offlineManager } from "@/lib/offline";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { useRecorderStore } from "@/stores/recorderStore";
import {
  resolveEffectiveTheme,
  THEME_STORAGE_KEY,
  useUiStore,
} from "@/stores/uiStore";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let waitingRegistration: ServiceWorkerRegistration | null = null;
let updateRequested = false;

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export async function promptInstallApp(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferredInstallPrompt) return "unavailable";
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  useOfflineStore.getState().setInstallPromptAvailable(false);
  return choice.outcome;
}

export function applyWaitingServiceWorkerUpdate(): boolean {
  const cookingActive = useCookingStore.getState().sessionId !== null;
  const recordingActive = useRecorderStore.getState().status === "recording";
  if (cookingActive || recordingActive) return false;

  if (waitingRegistration?.waiting) {
    updateRequested = true;
    waitingRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
    return true;
  }

  useOfflineStore.getState().setSwUpdateWaiting(false);
  if (typeof window !== "undefined") {
    window.location.reload();
  }
  return true;
}

export function PwaRuntime({ apiMode }: { apiMode: "mock" | "live" }) {
  const textSize = useUiStore((s) => s.textSize);
  const reducedMotionOverride = useUiStore((s) => s.reducedMotionOverride);
  const themePreference = useUiStore((s) => s.themePreference);
  const kitchenMode = useUiStore((s) => s.kitchenMode);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.textSize = textSize;
    document.documentElement.dataset.reducedMotion = String(Boolean(reducedMotionOverride));
    document.documentElement.dataset.kitchenMode = String(kitchenMode);
  }, [textSize, reducedMotionOverride, kitchenMode]);

  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const apply = () => {
      const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
      const resolved = resolveEffectiveTheme(themePreference, Boolean(mql?.matches));
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = kitchenMode ? "dark" : resolved;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);
      } catch {
        // ignore private mode storage error
      }
    };
    apply();
    if (themePreference !== "system" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => apply();
    mql.addEventListener?.("change", listener);
    return () => mql.removeEventListener?.("change", listener);
  }, [themePreference, kitchenMode]);

  useEffect(() => {
    const stopAnalytics = analyticsClient.start();
    const store = useOfflineStore.getState();
    store.setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void offlineManager.hydrateStore().then(() => {
      if (typeof navigator === "undefined" || navigator.onLine) {
        void offlineManager.checkForUpdates();
        void offlineManager.flushOutbox();
      }
    });

    const handleOnline = () => {
      useOfflineStore.getState().setOnline(true);
      void offlineManager.flushOutbox();
      void offlineManager.checkForUpdates();
    };
    const handleOffline = () => useOfflineStore.getState().setOnline(false);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredInstallPrompt = event as BeforeInstallPromptEvent;
      useOfflineStore.getState().setInstallPromptAvailable(true);
    };

    const handleAppInstalled = () => {
      deferredInstallPrompt = null;
      useOfflineStore.getState().setInstallPromptAvailable(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) => {
          useOfflineStore
            .getState()
            .setStorageEstimate(estimate.usage ?? 0, estimate.quota ?? 0);
        })
        .catch(() => undefined);
    }

    const params = new URLSearchParams(window.location.search);
    const forceSw =
      params.get("pwa") === "1" ||
      window.localStorage.getItem("cookalong.enable_sw_in_mock") === "1";
    const shouldRegisterSw =
      (apiMode !== "mock" || forceSw) &&
      typeof navigator !== "undefined" &&
      "serviceWorker" in navigator;

    const hadController =
      typeof navigator !== "undefined" &&
      "serviceWorker" in navigator &&
      Boolean(navigator.serviceWorker.controller);

    let refreshing = false;
    const handleControllerChange = () => {
      if (!updateRequested || !hadController || refreshing) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const cookingActive = useCookingStore.getState().sessionId !== null;
      const recordingActive = useRecorderStore.getState().status === "recording";
      if (cookingActive || recordingActive) return;
      refreshing = true;
      window.location.reload();
    };

    if (shouldRegisterSw) {
      navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          waitingRegistration = registration;
          if (registration.waiting) {
            useOfflineStore.getState().setSwUpdateWaiting(true);
          }
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                waitingRegistration = registration;
                useOfflineStore.getState().setSwUpdateWaiting(true);
              }
            });
          });
        })
        .catch(() => undefined);
    }

    return () => {
      stopAnalytics();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      }
    };
  }, [apiMode]);

  return null;
}
