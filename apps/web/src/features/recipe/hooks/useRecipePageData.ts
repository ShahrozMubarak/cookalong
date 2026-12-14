"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { useToast } from "@cookalong/ui";
import { triggerReceiptPrint } from "@/components/delight";
import { analyticsClient } from "@/lib/analytics";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { saveIntent } from "@/lib/intent";
import { cookbookKeys, listKeys, recipeKeys, sessionKeys } from "@/lib/query-keys";
import { offlineManager } from "@/lib/offline";
import { isOpenAccessTesting } from "@/lib/open-access";
import { useSession } from "@/lib/session";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { useOfflineStore } from "@/stores/offlineStore";

export type UnitOption = "original" | "metric" | "us" | "desi";

export function useRecipePageData(initialRecipe: MockRecipeDetail) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();
  const openAccess = isOpenAccessTesting();
  const isAuthed = openAccess || (sessionStatus === "authed" && user !== null);
  const downloads = useOfflineStore((s) => s.downloads);
  const [downloadError, setDownloadError] = useState<{ code: "quota" | "integrity" | "other"; message: string } | null>(null);

  const [servings, setServings] = useState(Math.max(1, initialRecipe.servings_default));
  const [unitSystem, setUnitSystem] = useState<UnitOption>("original");
  const [strictScaling, setStrictScaling] = useState(false);

  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    void offlineManager.hydrateStore();
    void analyticsClient.track({
      kind: "view",
      recipeId: initialRecipe.id,
      versionNo: initialRecipe.version_no ?? undefined,
      source: "direct",
      dedupeKey: `recipe-view:${initialRecipe.id}`,
    });
  }, [initialRecipe.id, initialRecipe.version_no]);

  const myStateQuery = useQuery({
    queryKey: [...recipeKeys.detail(initialRecipe.id), "my-state"],
    enabled: isAuthed,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.POST("/v1/recipes/my-state", {
        body: { recipe_ids: [initialRecipe.id] },
      });
      return res.data?.states?.[initialRecipe.id] ?? null;
    },
  });

  useEffect(() => {
    if (myStateQuery.data) {
      setSaved(myStateQuery.data.saved);
      setLiked(myStateQuery.data.liked);
    }
  }, [myStateQuery.data]);

  const scalingNeeded =
    servings !== initialRecipe.servings_default ||
    unitSystem !== "original" ||
    strictScaling;

  const scaledQuery = useQuery({
    queryKey: recipeKeys.scaled(initialRecipe.id, servings, unitSystem, strictScaling),
    enabled: scalingNeeded,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/scaled", {
        params: {
          path: { idOrSlug: initialRecipe.id },
          query: {
            servings,
            unit_system: unitSystem,
            strict: strictScaling,
          },
        },
      });
      const err = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (err) throw new Error(err.message);
      return res.data ?? null;
    },
  });

  const versionsQuery = useQuery({
    queryKey: recipeKeys.versions(initialRecipe.id),
    enabled: (initialRecipe.version_no ?? 1) > 1,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/versions", {
        params: { path: { idOrSlug: initialRecipe.id } },
      });
      return res.data?.versions ?? [];
    },
  });

  const commentsQuery = useQuery({
    queryKey: recipeKeys.comments(initialRecipe.id),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/comments", {
        params: { path: { idOrSlug: initialRecipe.id }, query: { limit: 20 } },
      });
      return res.data ?? { data: [], meta: { total_threads: 0, total_questions: 0, unanswered_questions: 0 } };
    },
  });

  const cookedQuery = useQuery({
    queryKey: [...recipeKeys.detail(initialRecipe.id), "cooked"],
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/cooked", {
        params: { path: { idOrSlug: initialRecipe.id }, query: { limit: 12 } },
      });
      return res.data ?? { data: [], rating_summary: { count: 0, avg: 0 } };
    },
  });

  const relatedQuery = useQuery({
    queryKey: recipeKeys.related(initialRecipe.id),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/related", {
        params: { path: { idOrSlug: initialRecipe.id }, query: { limit: 6 } },
      });
      return res.data?.data ?? [];
    },
  });

  const pairsWellQuery = useQuery({
    queryKey: recipeKeys.pairsWell(initialRecipe.id),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/recipes/{idOrSlug}/pairs-well-with", {
        params: { path: { idOrSlug: initialRecipe.id }, query: { limit: 6 } },
      });
      return res.data?.data ?? [];
    },
  });

  const openSessionQuery = useQuery({
    queryKey: [...sessionKeys.all, "open-cooking", initialRecipe.id],
    enabled: isAuthed,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/cooking-sessions", {
        params: { query: { status: "open", limit: 10 } },
      });
      const list = res.data?.data ?? [];
      return list.find((item) => item.recipe_id === initialRecipe.id) ?? null;
    },
  });

  const cookbooksQuery = useQuery({
    queryKey: cookbookKeys.list(),
    enabled: isAuthed,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/me/cookbooks");
      return res.data?.data ?? [];
    },
  });

  const listsQuery = useQuery({
    queryKey: listKeys.list(),
    enabled: isAuthed,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/shopping-lists");
      return res.data?.data ?? [];
    },
  });

  function requireAuthIntent(action: "save" | "like" | "follow", extra?: Record<string, unknown>) {
    saveIntent({
      action,
      payload: { recipeId: initialRecipe.id, ...extra },
      returnTo: `/r/${initialRecipe.slug}`,
    });
    router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${initialRecipe.slug}`)}`);
  }

  const toggleSaveMutation = useMutation({
    mutationFn: async (nextSaved: boolean) => {
      const api = getApiClient();
      const res = nextSaved
        ? await api.POST("/v1/recipes/{idOrSlug}/save", { params: { path: { idOrSlug: initialRecipe.id } } })
        : await api.DELETE("/v1/recipes/{idOrSlug}/save", { params: { path: { idOrSlug: initialRecipe.id } } });
      const err = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (err) throw new Error(err.message);
      return nextSaved;
    },
    onMutate: async (nextSaved) => {
      const prev = saved;
      setSaved(nextSaved);
      return { prev };
    },
    onError: (err, _next, ctx) => {
      if (ctx) setSaved(ctx.prev);
      notify({ title: err instanceof Error ? err.message : copy.errors.unknown, tone: "error" });
    },
  });

  const toggleLikeMutation = useMutation({
    mutationFn: async (nextLiked: boolean) => {
      const api = getApiClient();
      const res = nextLiked
        ? await api.POST("/v1/recipes/{idOrSlug}/like", { params: { path: { idOrSlug: initialRecipe.id } } })
        : await api.DELETE("/v1/recipes/{idOrSlug}/like", { params: { path: { idOrSlug: initialRecipe.id } } });
      const err = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (err) throw new Error(err.message);
      return nextLiked;
    },
    onMutate: async (nextLiked) => {
      const prev = liked;
      setLiked(nextLiked);
      return { prev };
    },
    onError: (err, _next, ctx) => {
      if (ctx) setLiked(ctx.prev);
      notify({ title: err instanceof Error ? err.message : copy.errors.unknown, tone: "error" });
    },
  });

  const toggleFollowMutation = useMutation({
    mutationFn: async (nextFollowing: boolean) => {
      const api = getApiClient();
      const res = nextFollowing
        ? await api.POST("/v1/users/{id}/follow", { params: { path: { id: initialRecipe.creator.id } } })
        : await api.DELETE("/v1/users/{id}/follow", { params: { path: { id: initialRecipe.creator.id } } });
      const err = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (err) throw new Error(err.message);
      return nextFollowing;
    },
    onMutate: async (nextFollowing) => {
      const prev = following;
      setFollowing(nextFollowing);
      return { prev };
    },
    onError: (err, _next, ctx) => {
      if (ctx) setFollowing(ctx.prev);
      notify({ title: err instanceof Error ? err.message : copy.errors.unknown, tone: "error" });
    },
  });

  function onToggleSave() {
    if (!isAuthed) return requireAuthIntent("save");
    if (toggleSaveMutation.isPending) return;
    toggleSaveMutation.mutate(!saved);
  }

  function onToggleLike() {
    if (!isAuthed) return requireAuthIntent("like");
    if (toggleLikeMutation.isPending) return;
    toggleLikeMutation.mutate(!liked);
  }

  function onToggleFollow() {
    if (!isAuthed) return requireAuthIntent("follow", { creatorId: initialRecipe.creator.id });
    if (toggleFollowMutation.isPending) return;
    toggleFollowMutation.mutate(!following);
  }

  async function onCreateCookbook(title: string) {
    const trimmed = title.trim();
    if (!trimmed) return;
    const api = getApiClient();
    const res = await api.POST("/v1/cookbooks", { body: { title: trimmed, visibility: "private" } });
    const err = getApiErrorResult(res as { error?: unknown; response?: Response });
    if (err) {
      notify({ title: err.message, tone: "error" });
      return;
    }
    if (res.data?.id) {
      await api.POST("/v1/cookbooks/{cookbookId}/recipes", {
        params: { path: { cookbookId: res.data.id } },
        body: { recipe_id: initialRecipe.id },
      });
    }
    await queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    notify({ title: `Added to ${trimmed}`, tone: "success" });
  }

  async function onAddToCookbook(cookbookId: string, title: string) {
    const api = getApiClient();
    const res = await api.POST("/v1/cookbooks/{cookbookId}/recipes", {
      params: { path: { cookbookId } },
      body: { recipe_id: initialRecipe.id },
    });
    const err = getApiErrorResult(res as { error?: unknown; response?: Response });
    if (err) {
      notify({ title: err.message, tone: "error" });
      return;
    }
    notify({ title: `Added to ${title}`, tone: "success" });
  }

  async function onAddToShoppingList(listId: string, listTitle: string) {
    const api = getApiClient();
    const res = await api.POST("/v1/shopping-lists/{id}/add-recipe", {
      params: { path: { id: listId } },
      body: { recipe_id: initialRecipe.id, servings, include_optional: true },
    });
    const err = getApiErrorResult(res as { error?: unknown; response?: Response });
    if (err) {
      notify({ title: err.message, tone: "error" });
      return;
    }
    const shownReceipt = triggerReceiptPrint({
      listId,
      listTitle,
      items: initialRecipe.ingredients.map((ing) => ({
        id: ing.id,
        quantity: ing.quantity !== null && ing.quantity !== undefined ? String(ing.quantity) : undefined,
        unit: ing.unit_code ?? undefined,
        name: ing.canonical_name ?? ing.raw_text,
      })),
      onOpenList: (id) => router.push(`/lists/${id}`),
      screenKey: `recipe:${initialRecipe.id}`,
    });
    if (!shownReceipt) {
      notify({ title: `Added ingredients to ${listTitle}`, tone: "success" });
    }
  }

  async function onDownloadOffline(tier: "lite" | "standard") {
    setDownloadError(null);
    try {
      await offlineManager.downloadRecipe(initialRecipe.id, tier, {
        fallbackRecipe: initialRecipe,
      });
      void analyticsClient.track({
        kind: "download",
        recipeId: initialRecipe.id,
        versionNo: initialRecipe.version_no ?? undefined,
        dedupeKey: `download:${initialRecipe.id}:${tier}`,
      });
      notify({ title: `${copy.recipe.downloaded} (${tier})`, tone: "success" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.unknown;
      const isQuota =
        msg.toLowerCase().includes("quota") ||
        (err instanceof DOMException && err.name === "QuotaExceededError");
      const code = isQuota ? "quota" : msg.toLowerCase().includes("checksum") ? "integrity" : "other";
      setDownloadError({
        code,
        message: isQuota
          ? copy.offline.quotaError
          : code === "integrity"
            ? copy.offline.integrityError
            : msg,
      });
      notify({
        title: isQuota ? copy.offline.quotaError : msg,
        tone: "error",
      });
    }
  }

  function onCancelOfflineDownload() {
    offlineManager.cancelDownload(initialRecipe.id);
  }

  async function onReportRecipe() {
    if (!isAuthed) {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${initialRecipe.slug}`)}`);
      return;
    }
    const api = getApiClient();
    await api.POST("/v1/reports", {
      body: {
        target_kind: "recipe",
        target_id: initialRecipe.id,
        reason: "Flagged from recipe page menu",
      },
    });
    notify({ title: copy.recipe.reportedToast, tone: "info" });
  }

  const userAvoidAllergens = user?.prefs?.avoid_allergens ?? [];
  const recipeAllergens = Array.from(
    new Set([...(initialRecipe.allergens ?? []), ...(initialRecipe.auto_allergens ?? [])]),
  );
  const matchingAllergens = recipeAllergens.filter((a) =>
    userAvoidAllergens.some((avoid) => avoid.toLowerCase() === a.toLowerCase()),
  );

  return {
    isAuthed,
    servings,
    setServings,
    unitSystem,
    setUnitSystem,
    strictScaling,
    setStrictScaling,
    saved,
    liked,
    following,
    onToggleSave,
    onToggleLike,
    onToggleFollow,
    scaledQuery,
    versionsQuery,
    commentsQuery,
    cookedQuery,
    relatedQuery,
    pairsWellQuery,
    openSessionQuery,
    cookbooksQuery,
    listsQuery,
    onCreateCookbook,
    onAddToCookbook,
    onAddToShoppingList,
    onDownloadOffline,
    onCancelOfflineDownload,
    downloadError,
    onReportRecipe,
    downloadEntry: downloads[initialRecipe.id] ?? null,
    matchingAllergens,
  };
}
