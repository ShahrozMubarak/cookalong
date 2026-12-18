"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ClipboardPaste,
  ImagePlus,
  Mic,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, ErrorState, Input, Skeleton, Tabs, useToast } from "@cookalong/ui";
import { ReorderList } from "@/components/reorder";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";
import { recipeKeys, studioKeys } from "@/lib/query-keys";
import { COOKING_STEP_IMAGES, getRecipeCoverUrl, getStepImageUrl } from "@/lib/recipeMedia";
import { uploadImageStub } from "@/lib/uploadStub";
import { useOfflineStore } from "@/stores/offlineStore";
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from "./draftStorage";
import { parseIngredientBlock } from "./ingredientParser";
import { PublishAndVersionsPanel } from "./PublishAndVersionsPanel";
import { AiTabPanel } from "../ai/AiTabPanel";
import { AudioRecorderWidget } from "../media/AudioRecorderWidget";
import { MediaTabPanel } from "../media/MediaTabPanel";
import {
  detectAllergensLocally,
  type BuilderIngredient,
  type BuilderRecipe,
  type BuilderStep,
  type BuilderTab,
} from "./types";

const VALID_TABS: BuilderTab[] = [
  "details",
  "ingredients",
  "steps",
  "media",
  "cues",
  "ai",
  "preview",
  "publish",
];

const MAY_CONTAIN_OPTIONS = ["peanut", "tree_nut", "dairy", "gluten", "egg", "soy", "sesame"];

function parseTab(val: string | null): BuilderTab {
  return VALID_TABS.includes(val as BuilderTab) ? (val as BuilderTab) : "details";
}

export function RecipeBuilderClient({
  recipeId,
  renderStepRecorderSlot,
  renderMediaTabSlot,
  renderAiTabSlot,
}: {
  recipeId: string;
  renderStepRecorderSlot?: (args: {
    recipe: BuilderRecipe;
    step: BuilderStep;
    onAttachAudio: (mediaId: string) => void;
  }) => ReactNode;
  renderMediaTabSlot?: (args: {
    recipe: BuilderRecipe;
    onJumpToSteps: (stepPos?: number) => void;
    onRecipeRefresh: () => void;
  }) => ReactNode;
  renderAiTabSlot?: (args: {
    recipe: BuilderRecipe;
    onJumpToTab: (tab: BuilderTab, stepPos?: number) => void;
    onRecipeRefresh: () => void;
  }) => ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? `/studio/recipes/${recipeId}/edit`;
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const online = useOfflineStore((s) => s.online);

  const activeTab = parseTab(searchParams?.get("tab") ?? null);
  const highlightedStepPos = Number(searchParams?.get("step") ?? "0") || null;

  const recipeQuery = useQuery({
    queryKey: recipeKeys.detail(recipeId),
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipeId)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load recipe draft.");
      return (await res.json()) as BuilderRecipe;
    },
  });

  const [draft, setDraft] = useState<BuilderRecipe | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "offline" | "error">("idle");
  const [conflictOpen, setConflictOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [coverError, setCoverError] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [cuisineInput, setCuisineInput] = useState("");
  const [sfxSearch, setSfxSearch] = useState("");
  const [cueStepIndex, setCueStepIndex] = useState(0);
  const [newCueText, setNewCueText] = useState("");
  const [newCueKind, setNewCueKind] = useState<"sound" | "sight" | "smell" | "texture">("sound");
  const [newCueAtMs, setNewCueAtMs] = useState(2000);
  const [newCueSfxId, setNewCueSfxId] = useState<string | null>(null);
  const [playingSfxId, setPlayingSfxId] = useState<string | null>(null);
  const [stepStagePhoto, setStepStagePhoto] = useState<Record<string, string>>({});

  const hydratedRef = useRef<string | null>(null);
  const hydratedUpdatedAtRef = useRef<string | null>(null);
  const mutationSeqRef = useRef(0);

  useEffect(() => {
    if (!recipeQuery.data) return;
    const serverData = recipeQuery.data;
    if (
      hydratedRef.current === serverData.id &&
      (dirty || (serverData.updated_at && hydratedUpdatedAtRef.current === serverData.updated_at))
    ) {
      return;
    }

    const localBackup = loadLocalDraft(recipeId);
    const merged: BuilderRecipe =
      localBackup && typeof localBackup.patch === "object"
        ? { ...serverData, ...(localBackup.patch as Partial<BuilderRecipe>) }
        : serverData;

    hydratedRef.current = serverData.id;
    hydratedUpdatedAtRef.current = serverData.updated_at ?? null;
    setDraft(merged);
    setTagsInput(merged.tags.map((t) => t.name).join(", "));
    setCuisineInput(merged.cuisine?.name ?? "");
    if (localBackup) {
      setDirty(true);
      setSaveState("offline");
    }
  }, [recipeQuery.data, recipeId, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const setUrlParams = useCallback(
    (tab: BuilderTab, stepPosition?: number) => {
      const next = new URLSearchParams(searchParams?.toString() ?? "");
      next.set("tab", tab);
      if (stepPosition && stepPosition > 0) {
        next.set("step", String(stepPosition));
      } else {
        next.delete("step");
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const persistToServer = useCallback(
    async (target: BuilderRecipe): Promise<boolean> => {
      const payload = {
        title: target.title,
        summary: target.summary,
        cover_media_id: target.cover_media_id,
        visibility: target.visibility,
        difficulty: target.difficulty,
        servings_default: target.servings_default,
        active_min: target.active_min,
        total_min: target.total_min,
        source: target.source,
        cuisine: cuisineInput.trim() || null,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        may_contain_allergens: target.may_contain_allergens,
        vault_id: target.vault_id ?? null,
        heirloom: target.visibility === "family" ? (target.heirloom ?? null) : null,
        ingredients: target.ingredients.map((ing, idx) => ({
          ...ing,
          position: idx + 1,
        })),
        steps: target.steps.map((st, idx) => ({
          id: st.id,
          position: idx + 1,
          title: st.title,
          text: st.text,
          audio_media_id: st.audio_media_id,
          timer_seconds: st.timer_seconds,
          timer_label: st.timer_label,
          tip: st.tip,
          is_passive: st.is_passive,
          heat: st.heat,
        })),
      };

      if (!online || (typeof navigator !== "undefined" && navigator.onLine === false)) {
        saveLocalDraft(recipeId, payload);
        setSaveState("offline");
        return false;
      }

      const seq = ++mutationSeqRef.current;
      setSaveState("saving");
      try {
        const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipeId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
        if (seq !== mutationSeqRef.current) {
          return true;
        }
        if (res.status === 409) {
          setSaveState("error");
          setConflictOpen(true);
          return false;
        }
        if (!res.ok) {
          saveLocalDraft(recipeId, payload);
          setSaveState("offline");
          return false;
        }
        const updated = (await res.json()) as BuilderRecipe;
        clearLocalDraft(recipeId);
        hydratedUpdatedAtRef.current = updated.updated_at ?? null;
        setDraft(updated);
        setDirty(false);
        setSaveState("saved");
        queryClient.setQueryData(recipeKeys.detail(recipeId), updated);
        return true;
      } catch {
        if (seq !== mutationSeqRef.current) return false;
        saveLocalDraft(recipeId, payload);
        setSaveState("offline");
        return false;
      }
    },
    [cuisineInput, online, queryClient, recipeId, tagsInput],
  );

  // Debounced autosave
  useEffect(() => {
    if (!dirty || !draft) return;
    const timer = setTimeout(() => {
      void persistToServer(draft);
    }, 650);
    return () => clearTimeout(timer);
  }, [dirty, draft, persistToServer]);

  // Auto-sync offline local draft when back online
  useEffect(() => {
    if (!online || !draft || saveState !== "offline") return;
    void persistToServer(draft);
  }, [online, draft, saveState, persistToServer]);

  const sfxQuery = useQuery({
    queryKey: studioKeys.sfx(sfxSearch),
    enabled: activeTab === "cues",
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (sfxSearch.trim()) qs.set("q", sfxSearch.trim());
      const res = await fetch(`/api/v1/sfx?${qs.toString()}`, { credentials: "include" });
      if (!res.ok) return { data: [] as Array<{ id: string; title: string; description: string; url: string; duration_ms: number }> };
      return (await res.json()) as {
        data: Array<{ id: string; title: string; description: string; url: string; duration_ms: number }>;
      };
    },
  });

  const saveCuesMutation = useMutation({
    mutationFn: async ({ stepId, cues }: { stepId: string; cues: BuilderStep["cues"] }) => {
      const res = await fetch(`/api/v1/steps/${encodeURIComponent(stepId)}/cues`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          cues: cues.map((c) => ({
            kind: c.kind,
            text: c.text,
            at_ms: c.at_ms,
            sfx_id: c.sfx_id,
            recorded_media_id: c.recorded_media_id,
          })),
        }),
      });
      if (!res.ok) throw new Error("Failed to save cues.");
    },
    onSuccess: () => {
      notify({ title: "Step cues saved", tone: "success" });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const updateDraft = useCallback((updater: (cur: BuilderRecipe) => BuilderRecipe) => {
    mutationSeqRef.current += 1;
    setDraft((cur) => {
      if (!cur) return cur;
      return updater(cur);
    });
    setDirty(true);
  }, []);

  const liveAllergens = useMemo(() => {
    if (!draft) return [];
    return detectAllergensLocally(draft.ingredients, draft.may_contain_allergens);
  }, [draft]);

  if (recipeQuery.isPending || !draft) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (recipeQuery.isError) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <ErrorState message={copy.errors.unknown} onRetry={() => void recipeQuery.refetch()} />
      </main>
    );
  }

  const handleCoverUpload = async (file: File | undefined) => {
    setCoverError(null);
    if (!file) return;
    const res = await uploadImageStub(file);
    if (!res.ok) {
      setCoverError(res.error);
      return;
    }
    updateDraft((cur) => ({ ...cur, cover_media_id: res.mediaId }));
  };

  const applyPastedIngredients = () => {
    const parsed = parseIngredientBlock(pasteText);
    if (parsed.length === 0) {
      setPasteOpen(false);
      return;
    }
    const basePos = draft.ingredients.length;
    const mapped: BuilderIngredient[] = parsed.map((p, idx) => ({
      id: `tmp-ing-${Date.now()}-${idx}`,
      group_name: p.group_name,
      position: basePos + idx + 1,
      raw_text: p.raw_text,
      quantity: p.quantity,
      unit_code: p.unit_code,
      note: p.note,
      optional: p.optional,
    }));
    updateDraft((cur) => ({ ...cur, ingredients: [...cur.ingredients, ...mapped] }));
    setPasteText("");
    setPasteOpen(false);
  };

  const statusText =
    saveState === "saving"
      ? copy.builder.saving
      : saveState === "offline"
        ? copy.builder.savedOffline
        : dirty
          ? copy.builder.unsaved
          : copy.builder.saved;

  const cueStep = draft.steps[cueStepIndex] ?? draft.steps[0];

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-5 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <div className="text-xs text-[var(--ui-muted)]">
            <Link href="/studio/recipes" className="underline">
              Studio recipes
            </Link>
            {" / "}
            <span>{draft.title || "Untitled draft"}</span>
          </div>
          <h1 className="text-2xl font-semibold">{draft.title || copy.builder.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={saveState === "offline" ? "warn" : "info"}>{statusText}</Badge>
          <Button
            type="button"
            variant="accent"
            disabled={saveState === "saving"}
            onClick={() => void persistToServer(draft)}
            className="!min-h-[40px] !px-4 !py-1.5 text-sm"
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            <span>{copy.builder.saveNow}</span>
          </Button>
        </div>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(val) => setUrlParams(parseTab(val))}
        items={[
          {
            value: "details",
            label: copy.builder.tabs.details,
            content: (
              <div className="space-y-4 max-w-2xl">
                <Input
                  label="Recipe title"
                  value={draft.title}
                  onChange={(e) => updateDraft((c) => ({ ...c, title: e.target.value }))}
                />
                <label className="block space-y-1">
                  <span className="font-medium">Summary</span>
                  <textarea
                    rows={3}
                    value={draft.summary}
                    onChange={(e) => updateDraft((c) => ({ ...c, summary: e.target.value }))}
                    className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="font-medium">Difficulty</span>
                    <select
                      aria-label="Difficulty"
                      value={draft.difficulty}
                      onChange={(e) =>
                        updateDraft((c) => ({
                          ...c,
                          difficulty: e.target.value as BuilderRecipe["difficulty"],
                        }))
                      }
                      className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                    >
                      <option value="easy">easy</option>
                      <option value="medium">medium</option>
                      <option value="hard">hard</option>
                    </select>
                  </label>
                  <Input
                    label="Default servings"
                    type="number"
                    min={1}
                    value={String(draft.servings_default)}
                    onChange={(e) =>
                      updateDraft((c) => ({
                        ...c,
                        servings_default: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                  <Input
                    label="Total minutes"
                    type="number"
                    min={1}
                    value={String(draft.total_min)}
                    onChange={(e) =>
                      updateDraft((c) => ({
                        ...c,
                        total_min: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Cuisine"
                    value={cuisineInput}
                    onChange={(e) => {
                      mutationSeqRef.current += 1;
                      setCuisineInput(e.target.value);
                      setDirty(true);
                    }}
                  />
                  <Input
                    label="Tags (comma separated)"
                    value={tagsInput}
                    onChange={(e) => {
                      mutationSeqRef.current += 1;
                      setTagsInput(e.target.value);
                      setDirty(true);
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-medium">Visibility</span>
                    <select
                      aria-label="Visibility"
                      value={draft.visibility}
                      onChange={(e) =>
                        updateDraft((c) => ({
                          ...c,
                          visibility: e.target.value as BuilderRecipe["visibility"],
                        }))
                      }
                      className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                    >
                      <option value="public">public</option>
                      <option value="unlisted">unlisted</option>
                      <option value="private">private</option>
                      <option value="family">family</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium">Source</span>
                    <select
                      aria-label="Source"
                      value={draft.source}
                      onChange={(e) =>
                        updateDraft((c) => ({
                          ...c,
                          source: e.target.value as BuilderRecipe["source"],
                        }))
                      }
                      className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                    >
                      <option value="original">original</option>
                      <option value="family">family</option>
                      <option value="adapted">adapted</option>
                    </select>
                  </label>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--cream)] sm:w-48">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getRecipeCoverUrl({ slug: draft.slug, id: draft.id })}
                        alt={`${draft.title || "Recipe"} cover preview`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                        16:9 Cover
                      </span>
                    </div>
                    <label className="block flex-1 space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[color:var(--text)]">
                        <ImagePlus aria-hidden="true" className="h-4 w-4 text-[var(--accent-text,#C83E2B)]" />
                        <span>Cover image</span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleCoverUpload(e.target.files?.[0])}
                        className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs"
                      />
                      {coverError ? <p role="alert" className="text-xs font-bold text-red-600">{coverError}</p> : null}
                      {draft.cover_media_id ? (
                        <p className="text-xs text-[var(--ui-muted)]">{`Cover ID: ${draft.cover_media_id}`}</p>
                      ) : null}
                    </label>
                  </div>
                </div>

                {draft.visibility === "family" ? (
                  <section className="border border-[var(--ui-border)] p-4 space-y-3" data-testid="heirloom-fields">
                    <h2 className="font-semibold text-sm">{copy.vaults.heirloomTitle}</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">{copy.vaults.heirloomCookNameLabel}</span>
                        <input
                          type="text"
                          value={draft.heirloom?.cook_name ?? ""}
                          onChange={(e) =>
                            updateDraft((c) => ({
                              ...c,
                              heirloom: { ...(c.heirloom ?? {}), cook_name: e.target.value },
                            }))
                          }
                          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">{copy.vaults.heirloomRelationLabel}</span>
                        <input
                          type="text"
                          value={draft.heirloom?.relation ?? ""}
                          onChange={(e) =>
                            updateDraft((c) => ({
                              ...c,
                              heirloom: { ...(c.heirloom ?? {}), relation: e.target.value },
                            }))
                          }
                          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium">{copy.vaults.heirloomStoryLabel}</span>
                      <textarea
                        rows={3}
                        value={draft.heirloom?.story ?? ""}
                        onChange={(e) =>
                          updateDraft((c) => ({
                            ...c,
                            heirloom: { ...(c.heirloom ?? {}), story: e.target.value },
                          }))
                        }
                        className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2 text-sm"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium">{copy.vaults.heirloomPhotoLabel}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          updateDraft((c) => ({
                            ...c,
                            heirloom: {
                              ...(c.heirloom ?? {}),
                              handwritten_photo_media_id: `heirloom-${file.name}`,
                            },
                          }));
                        }}
                      />
                      {draft.heirloom?.handwritten_photo_media_id ? (
                        <p className="text-[var(--ui-muted)]">
                          Attached: {draft.heirloom.handwritten_photo_media_id}
                        </p>
                      ) : null}
                    </label>
                  </section>
                ) : null}

                <section className="border border-[var(--ui-border)] p-4 space-y-3">
                  <h2 className="font-semibold">{copy.builder.allergensHeading}</h2>
                  <div className="space-y-1">
                    <div className="text-xs font-medium">{copy.builder.autoDetectedAllergens}</div>
                    <div className="flex flex-wrap gap-2" aria-label="Detected allergens">
                      {liveAllergens.length > 0 ? (
                        liveAllergens.map((alg) => (
                          <Badge key={alg} tone="warn">
                            {alg}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-[var(--ui-muted)]">None detected</span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium">{copy.builder.mayContainLabel}</div>
                    <div className="flex flex-wrap gap-3">
                      {MAY_CONTAIN_OPTIONS.map((alg) => {
                        const checked = draft.may_contain_allergens.includes(alg);
                        return (
                          <label key={alg} className="flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                updateDraft((cur) => ({
                                  ...cur,
                                  may_contain_allergens: e.target.checked
                                    ? [...cur.may_contain_allergens, alg]
                                    : cur.may_contain_allergens.filter((x) => x !== alg),
                                }))
                              }
                            />
                            <span>{alg}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </div>
            ),
          },
          {
            value: "ingredients",
            label: `${copy.builder.tabs.ingredients} (${draft.ingredients.length})`,
            content: (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="accent"
                    onClick={() =>
                      updateDraft((cur) => ({
                        ...cur,
                        ingredients: [
                          ...cur.ingredients,
                          {
                            id: `tmp-ing-${Date.now()}`,
                            group_name: "Main",
                            position: cur.ingredients.length + 1,
                            raw_text: "",
                            quantity: null,
                            unit_code: null,
                            note: "",
                            optional: false,
                          },
                        ],
                      }))
                    }
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    <span>{copy.builder.addIngredient}</span>
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setPasteOpen(true)}>
                    <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
                    <span>{copy.builder.pasteListCta}</span>
                  </Button>
                </div>

                <ReorderList
                  as="ul"
                  dataTestId="builder-ingredients-reorder"
                  listLabel={copy.builder.tabs.ingredients}
                  className="space-y-2"
                  items={draft.ingredients}
                  getId={(ing) => ing.id}
                  getLabel={(ing, ) => ing.raw_text || "Ingredient"}
                  onReorder={(nextIngredients) =>
                    updateDraft((cur) => ({ ...cur, ingredients: nextIngredients }))
                  }
                  getMoveLabels={(_, idx) => ({
                    upLabel: `${copy.builder.moveUp} #${idx + 1}`,
                    downLabel: `${copy.builder.moveDown} #${idx + 1}`,
                    upText: `${copy.builder.moveUp} #${idx + 1}`,
                    downText: `${copy.builder.moveDown} #${idx + 1}`,
                  })}
                  itemClassName="border border-[var(--ui-border)] bg-[var(--surface)] p-3 flex flex-wrap items-end gap-2 rounded-[var(--radius-control)]"
                  renderItem={(ing, idx, controls) => (
                    <>
                      {controls.dragHandle}
                      <div className="w-28">
                        <Input
                          label="Group"
                          value={ing.group_name}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              ingredients: cur.ingredients.map((x, i) =>
                                i === idx ? { ...x, group_name: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                      </div>
                      <div className="min-w-[220px] flex-1">
                        <Input
                          label={`Ingredient ${idx + 1}`}
                          value={ing.raw_text}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              ingredients: cur.ingredients.map((x, i) =>
                                i === idx ? { ...x, raw_text: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                      </div>
                      <label className="flex items-center gap-1 text-xs pb-2">
                        <input
                          type="checkbox"
                          checked={ing.optional}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              ingredients: cur.ingredients.map((x, i) =>
                                i === idx ? { ...x, optional: e.target.checked } : x,
                              ),
                            }))
                          }
                        />
                        <span>Optional</span>
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {controls.moveUpButton}
                        {controls.moveDownButton}
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            updateDraft((cur) => ({
                              ...cur,
                              ingredients: cur.ingredients.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </>
                  )}
                />
              </div>
            ),
          },
          {
            value: "steps",
            label: `${copy.builder.tabs.steps} (${draft.steps.length})`,
            content: (
              <div className="space-y-4">
                <Button
                  type="button"
                  variant="accent"
                  onClick={() =>
                    updateDraft((cur) => ({
                      ...cur,
                      steps: [
                        ...cur.steps,
                        {
                          id: `tmp-step-${Date.now()}`,
                          position: cur.steps.length + 1,
                          title: `Step ${cur.steps.length + 1}`,
                          text: "",
                          audio_media_id: null,
                          timer_seconds: null,
                          timer_label: "",
                          tip: "",
                          is_passive: false,
                          heat: "medium",
                          media: [],
                          cues: [],
                        },
                      ],
                    }))
                  }
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  <span>{copy.builder.addStep}</span>
                </Button>

                <ReorderList
                  as="ol"
                  dataTestId="builder-steps-reorder"
                  listLabel={copy.builder.tabs.steps}
                  className="space-y-4"
                  items={draft.steps}
                  getId={(step) => step.id}
                  getLabel={(step) => step.title || `Step ${step.position}`}
                  onReorder={(nextSteps) =>
                    updateDraft((cur) => ({
                      ...cur,
                      steps: nextSteps.map((s, p) => ({
                        ...s,
                        position: p + 1,
                      })),
                    }))
                  }
                  getMoveLabels={(_, idx) => ({
                    upLabel: `${copy.builder.moveUp} step ${idx + 1}`,
                    downLabel: `${copy.builder.moveDown} step ${idx + 1}`,
                    upText: `${copy.builder.moveUp} step ${idx + 1}`,
                    downText: `${copy.builder.moveDown} step ${idx + 1}`,
                  })}
                  itemClassName={(step) => {
                    const isHighlighted = highlightedStepPos === step.position;
                    return `border p-4 space-y-3 rounded-[var(--radius-control)] bg-[var(--surface)] ${
                      isHighlighted ? "border-[var(--ui-fg)]" : "border-[var(--ui-border)]"
                    }`;
                  }}
                  renderItem={(step, idx, controls) => (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-[var(--accent,#F2705C)] px-2 text-xs font-extrabold text-[#0B0B0C]">
                            {idx + 1}
                          </span>
                          <span className="font-extrabold text-base">{`Step ${idx + 1}`}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              step.audio_media_id
                                ? "bg-[var(--basil,#BFD8B4)] text-[var(--basil-text,#225430)]"
                                : "bg-[var(--cream,#F3E7D3)] text-[var(--ink-muted,#524E48)]"
                            }`}
                          >
                            <Mic aria-hidden="true" className="h-3 w-3" />
                            <span>
                              {step.audio_media_id
                                ? `Attached audio clip: ${step.audio_media_id.slice(0, 8)}…`
                                : "No audio clip recorded yet."}
                            </span>
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {controls.dragHandle}
                          {controls.moveUpButton}
                          {controls.moveDownButton}
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              updateDraft((cur) => ({
                                ...cur,
                                steps: cur.steps
                                  .filter((_, i) => i !== idx)
                                  .map((s, p) => ({ ...s, position: p + 1 })),
                              }))
                            }
                            className="!min-h-[36px] !px-2.5 !py-1 text-xs"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Remove step</span>
                          </Button>
                        </div>
                      </div>

                      <Input
                        label={`Step ${idx + 1} title`}
                        value={step.title}
                        onChange={(e) =>
                          updateDraft((cur) => ({
                            ...cur,
                            steps: cur.steps.map((s, i) =>
                              i === idx ? { ...s, title: e.target.value } : s,
                            ),
                          }))
                        }
                      />

                      <label className="block space-y-1">
                        <span className="font-medium">Instructions</span>
                        <textarea
                          rows={2}
                          value={step.text}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s, i) =>
                                i === idx ? { ...s, text: e.target.value } : s,
                              ),
                            }))
                          }
                          className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
                        />
                      </label>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="block space-y-1">
                          <span className="font-medium">Heat</span>
                          <select
                            aria-label={`Step ${idx + 1} heat`}
                            value={step.heat ?? "medium"}
                            onChange={(e) =>
                              updateDraft((cur) => ({
                                ...cur,
                                steps: cur.steps.map((s, i) =>
                                  i === idx
                                    ? {
                                        ...s,
                                        heat: (e.target.value || null) as BuilderStep["heat"],
                                      }
                                    : s,
                                ),
                              }))
                            }
                            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                          >
                            <option value="low">low</option>
                            <option value="medium-low">medium-low</option>
                            <option value="medium">medium</option>
                            <option value="medium-high">medium-high</option>
                            <option value="high">high</option>
                          </select>
                        </label>
                        <Input
                          label={`Step ${idx + 1} timer (sec)`}
                          type="number"
                          min={0}
                          value={step.timer_seconds ? String(step.timer_seconds) : ""}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s, i) =>
                                i === idx
                                  ? {
                                      ...s,
                                      timer_seconds: e.target.value ? Number(e.target.value) : null,
                                    }
                                  : s,
                              ),
                            }))
                          }
                        />
                        <Input
                          label={`Step ${idx + 1} tip`}
                          value={step.tip}
                          onChange={(e) =>
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s, i) =>
                                i === idx ? { ...s, tip: e.target.value } : s,
                              ),
                            }))
                          }
                        />
                      </div>

                      {/* Visual Stage Photo Preview & One-Click Picker beside Cooking Audio */}
                      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--cream)] sm:w-44">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={
                                stepStagePhoto[step.id] ??
                                getStepImageUrl(idx, `${step.title} ${step.text}`)
                              }
                              alt={`Step ${idx + 1} cooking stage photo`}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
                              <Volume2 aria-hidden="true" className="h-3 w-3 text-[var(--accent,#F2705C)]" />
                              {step.audio_media_id ? "Audio synced" : "Stage visual"}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[color:var(--text)]">
                              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
                              <span>Pick a cooking stage photo for this audio step</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {COOKING_STEP_IMAGES.map((stage) => {
                                const currentSrc =
                                  stepStagePhoto[step.id] ??
                                  getStepImageUrl(idx, `${step.title} ${step.text}`);
                                const isSelected = currentSrc === stage.src;
                                return (
                                  <button
                                    key={stage.id}
                                    type="button"
                                    onClick={() =>
                                      setStepStagePhoto((cur) => ({
                                        ...cur,
                                        [step.id]: stage.src,
                                      }))
                                    }
                                    className={`group overflow-hidden rounded-xl border text-left transition-all ${
                                      isSelected
                                        ? "border-[var(--accent,#F2705C)] ring-2 ring-[var(--accent,#F2705C)]/35 bg-[var(--blush,#F6D2C9)]/40"
                                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                                    }`}
                                  >
                                    <div className="aspect-video w-full overflow-hidden bg-[var(--cream)]">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={stage.src}
                                        alt={stage.caption}
                                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                      />
                                    </div>
                                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold text-[color:var(--text)]">
                                      <span>{stage.label}</span>
                                      {isSelected ? (
                                        <Check
                                          aria-hidden="true"
                                          className="h-3 w-3 text-[var(--accent-text,#C83E2B)]"
                                        />
                                      ) : null}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {renderStepRecorderSlot ? (
                        renderStepRecorderSlot({
                          recipe: draft,
                          step,
                          onAttachAudio: (mediaId) =>
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s, i) =>
                                i === idx ? { ...s, audio_media_id: mediaId } : s,
                              ),
                            })),
                        })
                      ) : (
                        <AudioRecorderWidget
                          stepId={step.id}
                          stepLabel={`Step ${step.position}: ${step.title}`}
                          onUploaded={(mediaId) =>
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s, i) =>
                                i === idx ? { ...s, audio_media_id: mediaId } : s,
                              ),
                            }))
                          }
                        />
                      )}
                    </>
                  )}
                />
              </div>
            ),
          },
          {
            value: "media",
            label: copy.builder.tabs.media,
            content: renderMediaTabSlot ? (
              renderMediaTabSlot({
                recipe: draft,
                onJumpToSteps: (pos) => setUrlParams("steps", pos),
                onRecipeRefresh: () => void recipeQuery.refetch(),
              })
            ) : (
              <MediaTabPanel
                recipe={draft}
                onJumpToSteps={(pos) => setUrlParams("steps", pos)}
                onRecipeRefresh={() => void recipeQuery.refetch()}
              />
            ),
          },
          {
            value: "cues",
            label: copy.builder.tabs.cues,
            content: (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold text-base">{copy.builder.cuesHeading}</h2>
                  {draft.steps.length > 0 ? (
                    <label className="flex items-center gap-2">
                      <span>Target step:</span>
                      <select
                        aria-label="Cue target step"
                        value={String(cueStepIndex)}
                        onChange={(e) => setCueStepIndex(Number(e.target.value))}
                        className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                      >
                        {draft.steps.map((s, i) => (
                          <option key={s.id} value={String(i)}>
                            {`Step ${s.position}: ${s.title}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>

                {cueStep ? (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <section className="border border-[var(--ui-border)] p-4 space-y-3">
                      <h3 className="font-semibold">{`Cues on ${cueStep.title}`}</h3>
                      {cueStep.cues.length === 0 ? (
                        <p className="text-xs text-[var(--ui-muted)]">No cues on this step yet.</p>
                      ) : (
                        <ul className="space-y-2">
                          {cueStep.cues.map((cue) => (
                            <li
                              key={cue.id}
                              className="border border-[var(--ui-border)] p-2 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <div className="font-medium">{`${cue.kind.toUpperCase()}: ${cue.text}`}</div>
                                <div className="text-xs text-[var(--ui-muted)]">
                                  {`at ${cue.at_ms ?? 0}ms${cue.sfx_id ? ` · SFX ${cue.sfx_id.slice(0, 8)}` : ""}`}
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => {
                                  const nextCues = cueStep.cues.filter((c) => c.id !== cue.id);
                                  updateDraft((cur) => ({
                                    ...cur,
                                    steps: cur.steps.map((s) =>
                                      s.id === cueStep.id ? { ...s, cues: nextCues } : s,
                                    ),
                                  }));
                                  saveCuesMutation.mutate({ stepId: cueStep.id, cues: nextCues });
                                }}
                              >
                                Remove
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="border-t border-[var(--ui-border)] pt-3 space-y-2">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <label className="block space-y-1">
                            <span className="text-xs font-medium">Cue kind</span>
                            <select
                              aria-label="Cue kind"
                              value={newCueKind}
                              onChange={(e) =>
                                setNewCueKind(e.target.value as "sound" | "sight" | "smell" | "texture")
                              }
                              className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                            >
                              <option value="sound">sound</option>
                              <option value="sight">sight</option>
                              <option value="smell">smell</option>
                              <option value="texture">texture</option>
                            </select>
                          </label>
                          <Input
                            label="Timestamp (ms)"
                            type="number"
                            min={0}
                            value={String(newCueAtMs)}
                            onChange={(e) => setNewCueAtMs(Number(e.target.value) || 0)}
                          />
                        </div>
                        <Input
                          label="Cue description"
                          value={newCueText}
                          onChange={(e) => setNewCueText(e.target.value)}
                          placeholder="e.g. Listen for cumin seeds sputtering"
                        />
                        <Button
                          type="button"
                          disabled={!newCueText.trim()}
                          onClick={() => {
                            const added = {
                              id: `tmp-cue-${Date.now()}`,
                              step_id: cueStep.id,
                              kind: newCueKind,
                              text: newCueText.trim(),
                              at_ms: newCueAtMs,
                              sfx_id: newCueSfxId,
                              recorded_media_id: null,
                              source: "creator" as const,
                              approved: true,
                            };
                            const nextCues = [...cueStep.cues, added];
                            updateDraft((cur) => ({
                              ...cur,
                              steps: cur.steps.map((s) =>
                                s.id === cueStep.id ? { ...s, cues: nextCues } : s,
                              ),
                            }));
                            saveCuesMutation.mutate({ stepId: cueStep.id, cues: nextCues });
                            setNewCueText("");
                            setNewCueSfxId(null);
                          }}
                        >
                          {copy.builder.attachCue}
                        </Button>
                      </div>
                    </section>

                    <section className="border border-[var(--ui-border)] p-4 space-y-3">
                      <Input
                        label={copy.builder.sfxSearchLabel}
                        value={sfxSearch}
                        onChange={(e) => setSfxSearch(e.target.value)}
                        placeholder="sizzle, simmer, tadka..."
                      />
                      <ul className="space-y-2">
                        {(sfxQuery.data?.data ?? []).map((sfx) => (
                          <li
                            key={sfx.id}
                            className="border border-[var(--ui-border)] p-2 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-medium">{sfx.title}</div>
                              <div className="text-xs text-[var(--ui-muted)]">{sfx.description}</div>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() =>
                                  setPlayingSfxId((cur) => (cur === sfx.id ? null : sfx.id))
                                }
                              >
                                {playingSfxId === sfx.id ? "Stop preview" : copy.builder.previewSfx}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                  setNewCueSfxId(sfx.id);
                                  if (!newCueText.trim()) setNewCueText(sfx.title);
                                }}
                              >
                                Select SFX
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--ui-muted)]">Add a step before attaching cues.</p>
                )}
              </div>
            ),
          },
          {
            value: "ai",
            label: copy.builder.tabs.ai,
            content: renderAiTabSlot ? (
              renderAiTabSlot({
                recipe: draft,
                onJumpToTab: setUrlParams,
                onRecipeRefresh: () => void recipeQuery.refetch(),
              })
            ) : (
              <AiTabPanel
                recipe={draft}
                onJumpToTab={setUrlParams}
                onRecipeRefresh={() => void recipeQuery.refetch()}
              />
            ),
          },
          {
            value: "preview",
            label: copy.builder.tabs.preview,
            content: (
              <div className="space-y-4">
                <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-xs">
                  {copy.builder.unapprovedAiHiddenNotice}
                </div>
                <h2 className="text-lg font-semibold">{copy.builder.previewHeading}</h2>
                <ol className="space-y-3">
                  {draft.steps.map((step, idx) => {
                    const visibleMedia = step.media.filter(
                      (m) => m.source === "creator" || m.approved,
                    );
                    const previewThumb =
                      stepStagePhoto[step.id] ?? getStepImageUrl(idx, `${step.title} ${step.text}`);
                    return (
                      <li
                        key={step.id}
                        className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row"
                      >
                        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[var(--cream)] sm:w-44">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewThumb}
                            alt={`Step ${step.position} preview`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-2 top-2 inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[var(--accent,#F2705C)] px-1.5 text-xs font-extrabold text-[#0B0B0C]">
                            {step.position}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="font-extrabold text-[color:var(--text)]">{`Step ${step.position}: ${step.title}`}</div>
                          <p className="text-sm text-[color:var(--text)]">{step.text}</p>
                          <div className="flex flex-wrap gap-2">
                            {visibleMedia.map((m) => (
                              <div
                                key={m.id}
                                className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs space-y-1"
                              >
                                <div className="font-semibold">{m.alt_text || "Step visual"}</div>
                                {m.source === "ai" || m.media?.ai_generated ? (
                                  <Badge tone="info">AI generated</Badge>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ),
          },
          {
            value: "publish",
            label: copy.builder.tabs.publish,
            content: (
              <PublishAndVersionsPanel
                recipe={draft}
                onJumpTo={setUrlParams}
                onSaveBeforePublish={() => persistToServer(draft)}
                onPublishedOrRestored={(next) => {
                  mutationSeqRef.current += 1;
                  hydratedRef.current = next.id;
                  hydratedUpdatedAtRef.current = next.updated_at ?? null;
                  setDraft(next);
                  setDirty(false);
                  queryClient.setQueryData(recipeKeys.detail(recipeId), next);
                }}
              />
            ),
          },
        ]}
      />

      <Dialog
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        title={copy.builder.pasteListTitle}
        description="Paste one ingredient per line (supports optional Section: headings, Desi units, and notes)."
      >
        <div className="space-y-3 text-sm">
          <textarea
            rows={6}
            aria-label={copy.builder.pasteListTitle}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"For gravy:\n500 g boneless chicken\n1/2 katori yogurt, whisked"}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPasteOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={applyPastedIngredients}>
              {copy.builder.pasteListApply}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        title={copy.builder.conflictTitle}
        description={copy.builder.conflictDesc}
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              clearLocalDraft(recipeId);
              setDirty(false);
              setConflictOpen(false);
              void recipeQuery.refetch();
            }}
          >
            {copy.builder.conflictReload}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setConflictOpen(false);
              if (draft) {
                const sanitized: BuilderRecipe = {
                  ...draft,
                  title: draft.title.replace("[CONFLICT]", "").trim() || draft.title,
                };
                setDraft(sanitized);
                void persistToServer(sanitized);
              }
            }}
          >
            {copy.builder.conflictKeep}
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
