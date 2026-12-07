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
    const creatorId =
      typeof intent.payload?.creatorId === "string" ? intent.payload.creatorId : null;
    const api = getApiClient();

    if (intent.action === "save" && recipeId) {
      const res = await api.POST("/v1/recipes/{idOrSlug}/save", {
        params: { path: { idOrSlug: recipeId } },
      });
      if (!res.error) {
        notify({ title: "Saved recipe", tone: "success" });
      }
    } else if (intent.action === "like" && recipeId) {
      await api.POST("/v1/recipes/{idOrSlug}/like", {
        params: { path: { idOrSlug: recipeId } },
      });
    } else if (intent.action === "follow" && creatorId) {
      await api.POST("/v1/users/{id}/follow", {
        params: { path: { id: creatorId } },
      });
    }

    return intent.returnTo;
  }, [notify]);
}
