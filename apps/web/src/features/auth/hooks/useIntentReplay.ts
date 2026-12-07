"use client";

import { useCallback } from "react";
import { useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { consumeIntent } from "@/lib/intent";

export function useIntentReplay() {
  const { notify } = useToast();

  return useCallback(async (): Promise<string | null> => {
    const intent = consumeIntent();
    if (!intent) return null;

    const recipeId =
      typeof intent.payload?.recipeId === "string" ? intent.payload.recipeId : null;

    if (intent.action === "save" && recipeId) {
      const api = getApiClient();
      const res = await api.POST("/v1/recipes/{idOrSlug}/save", {
        params: { path: { idOrSlug: recipeId } },
      });
      if (!res.error) {
        notify({ title: "Saved recipe", tone: "success" });
      }
    }

    return intent.returnTo;
  }, [notify]);
}
