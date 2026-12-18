"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { ReorderList, writeStoredOrder } from "@/components/reorder";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { dawatKeys } from "@/lib/query-keys";
import {
  formatClockTime,
  formatLocalDateTimeValue,
  type DawatPlanPreview,
} from "./dawatSchedule";
import { DawatTimelineView } from "./DawatTimelineView";

interface SelectedDish {
  recipe_id: string;
  title: string;
  servings: number;
  serve_temp: "hot" | "warm" | "cold";
}

interface RecipeSummaryOption {
  id: string;
  title: string;
  servings: number;
  total_time_minutes: number | null;
}

export function DawatPlannerClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const formRef = useRef<HTMLFormElement | null>(null);

  const [title, setTitle] = useState<string>(copy.dawat.planTitleDefault);
  const [serveAtLocal, setServeAtLocal] = useState("");
  const [cooks, setCooks] = useState(1);
  const [burners, setBurners] = useState(2);
  const [ovens, setOvens] = useState(1);
  const [dishQuery, setDishQuery] = useState("");
  const [selectedDishes, setSelectedDishes] = useState<SelectedDish[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewPlan, setPreviewPlan] = useState<DawatPlanPreview | null>(null);

  useEffect(() => {
    setServeAtLocal((prev) => {
      if (prev) return prev;
      return formatLocalDateTimeValue(new Date(Date.now() + 90 * 60_000));
    });
  }, []);

  const plansQuery = useQuery({
    queryKey: dawatKeys.list(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/dawat/plans");
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.plans;
    },
  });

  const dishesCatalogQuery = useQuery({
    queryKey: ["dawat", "dish-catalog"],
    queryFn: async () => {
      const api = getApiClient();
      const [recipesRes, savedRes] = await Promise.all([
        api.GET("/v1/recipes", { params: { query: { limit: 20 } } }),
        api.GET("/v1/me/saved"),
      ]);
      const combined = new Map<string, RecipeSummaryOption>();
      for (const item of savedRes.data?.data ?? []) {
        combined.set(item.recipe.id, {
          id: item.recipe.id,
          title: item.recipe.title,
          servings: 4,
          total_time_minutes: item.recipe.total_min ?? null,
        });
      }
      for (const item of recipesRes.data?.data ?? []) {
        combined.set(item.id, {
          id: item.id,
          title: item.title,
          servings: 4,
          total_time_minutes: item.total_min ?? null,
        });
      }
      return Array.from(combined.values());
    },
  });

  const filteredCatalog = useMemo(() => {
    const all = dishesCatalogQuery.data ?? [];
    const q = dishQuery.trim().toLowerCase();
    const chosenIds = new Set(selectedDishes.map((d) => d.recipe_id));
    return all
      .filter((r) => !chosenIds.has(r.id))
      .filter((r) => !q || r.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [dishesCatalogQuery.data, dishQuery, selectedDishes]);

  const previewMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const serveIso = serveAtLocal
        ? new Date(serveAtLocal).toISOString()
        : new Date(Date.now() + 90 * 60_000).toISOString();
      const res = await api.POST("/v1/dawat/plan", {
        body: {
          title: title.trim() || copy.dawat.planTitleDefault,
          serve_at: serveIso,
          cooks,
          burners,
          ovens,
          recipes: selectedDishes.map((d) => ({
            recipe_id: d.recipe_id,
            servings: d.servings,
            serve_temp: d.serve_temp,
          })),
        },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: (plan) => {
      setFormError(null);
      setPreviewPlan(plan);
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const serveIso = serveAtLocal
        ? new Date(serveAtLocal).toISOString()
        : new Date(Date.now() + 90 * 60_000).toISOString();
      const res = await api.POST("/v1/dawat/plans", {
        body: {
          title: title.trim() || copy.dawat.planTitleDefault,
          serve_at: serveIso,
          cooks,
          burners,
          ovens,
          recipes: selectedDishes.map((d) => ({
            recipe_id: d.recipe_id,
            servings: d.servings,
            serve_temp: d.serve_temp,
          })),
        },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: dawatKeys.list() });
      notify({ title: copy.dawat.savedToastTitle, tone: "success" });
      router.push(`/dawat/${saved.id}`);
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  function addDish(option: RecipeSummaryOption) {
    setSelectedDishes((prev) => {
      if (prev.some((d) => d.recipe_id === option.id)) return prev;
      return [
        ...prev,
        {
          recipe_id: option.id,
          title: option.title,
          servings: Math.max(1, option.servings || 4),
          serve_temp: "hot",
        },
      ];
    });
    setFormError(null);
  }

  function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    if (selectedDishes.length === 0) {
      setFormError(copy.dawat.noDishesError);
      return;
    }
    previewMutation.mutate();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-[-0.035em] text-[var(--color-text)]">
          Dawat <span className="rv-hl-tomato">Planner</span>
        </h1>
      </header>

      <section
        aria-label={copy.dawat.plannerTabLabel}
        className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8 space-y-6"
      >
        <form ref={formRef} onSubmit={handleCreatePlan} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="dawat-title"
              label={copy.dawat.planTitleLabel}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
            <Input
              id="dawat-serve-at"
              label={copy.dawat.serveAtLabel}
              type="datetime-local"
              value={serveAtLocal}
              onChange={(e) => setServeAtLocal(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              id="dawat-cooks"
              label={copy.dawat.cooksLabel}
              type="number"
              min={1}
              max={3}
              value={cooks}
              onChange={(e) =>
                setCooks(Math.max(1, Math.min(3, Number(e.target.value) || 1)))
              }
            />
            <Input
              id="dawat-burners"
              label={copy.dawat.burnersLabel}
              type="number"
              min={1}
              max={8}
              value={burners}
              onChange={(e) =>
                setBurners(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
              }
            />
            <Input
              id="dawat-ovens"
              label={copy.dawat.ovensLabel}
              type="number"
              min={0}
              max={4}
              value={ovens}
              onChange={(e) =>
                setOvens(Math.max(0, Math.min(4, Number(e.target.value) || 0)))
              }
            />
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {copy.dawat.addDishTitle}
            </h2>
            <Input
              label={copy.dawat.addDishCta}
              placeholder={copy.dawat.searchDishesPlaceholder}
              value={dishQuery}
              onChange={(e) => setDishQuery(e.target.value)}
            />
            {filteredCatalog.length > 0 && (
              <div className="flex flex-wrap gap-2.5" data-testid="dawat-dish-picker">
                {filteredCatalog.slice(0, dishQuery.trim() ? 8 : 4).map((option) => (
                  <Button
                    key={option.id}
                    type="button"
                    variant="secondary"
                    onClick={() => addDish(option)}
                  >
                    + {option.title}
                  </Button>
                ))}
              </div>
            )}

            {selectedDishes.length > 0 && (
              <ReorderList
                as="ul"
                dataTestId="dawat-selected-dishes"
                listLabel={copy.dawat.addDishTitle}
                className="space-y-2"
                items={selectedDishes}
                getId={(d) => d.recipe_id}
                getLabel={(d) => d.title}
                onReorder={(nextDishes) => {
                  setSelectedDishes(nextDishes);
                  writeStoredOrder(
                    "cookalong.layout.dawat.v1",
                    nextDishes.map((d) => d.recipe_id),
                  );
                }}
                itemClassName="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3"
                renderItem={(dish, _idx, controls) => (
                  <>
                    <div className="flex items-center gap-2">
                      {controls.dragHandle}
                      <span className="font-medium text-sm text-[var(--color-text)]">
                        {dish.title}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {controls.moveUpButton}
                      {controls.moveDownButton}
                      <label className="text-xs text-[var(--color-muted)] flex items-center gap-1">
                        {copy.dawat.servingsLabel}
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={dish.servings}
                          onChange={(e) => {
                            const val = Math.max(1, Math.min(24, Number(e.target.value) || 1));
                            setSelectedDishes((prev) =>
                              prev.map((d) =>
                                d.recipe_id === dish.recipe_id ? { ...d, servings: val } : d,
                              ),
                            );
                          }}
                          className="w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm text-[var(--color-text)]"
                        />
                      </label>
                      <label className="text-xs text-[var(--color-muted)] flex items-center gap-1">
                        {copy.dawat.serveTempLabel}
                        <select
                          value={dish.serve_temp}
                          onChange={(e) => {
                            const val = e.target.value as "hot" | "warm" | "cold";
                            setSelectedDishes((prev) =>
                              prev.map((d) =>
                                d.recipe_id === dish.recipe_id ? { ...d, serve_temp: val } : d,
                              ),
                            );
                          }}
                          className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm text-[var(--color-text)]"
                        >
                          <option value="hot">{copy.dawat.serveTempOptions.hot}</option>
                          <option value="warm">{copy.dawat.serveTempOptions.warm}</option>
                          <option value="cold">{copy.dawat.serveTempOptions.cold}</option>
                        </select>
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setSelectedDishes((prev) =>
                            prev.filter((d) => d.recipe_id !== dish.recipe_id),
                          )
                        }
                      >
                        {copy.dawat.removeDishCta}
                      </Button>
                    </div>
                  </>
                )}
              />
            )}
          </div>

          {formError && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              disabled={previewMutation.isPending}
              className="!rounded-full !border-transparent !bg-[var(--accent)] !px-7 !font-extrabold !text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] hover:!bg-[var(--accent-press)]"
            >
              {previewMutation.isPending ? copy.dawat.creatingPlanCta : copy.dawat.createPlanCta}
            </Button>
          </div>
        </form>
      </section>

      {previewPlan && (
        <section
          aria-label={copy.dawat.timelineTitle}
          data-testid="dawat-plan-preview"
          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[var(--color-text)]">
              {title.trim() || copy.dawat.planTitleDefault}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPreviewPlan(null);
                  formRef.current?.querySelector("input")?.focus();
                }}
              >
                {copy.dawat.editInputsCta}
              </Button>
              <Button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? copy.dawat.savingPlanCta : copy.dawat.savePlanCta}
              </Button>
            </div>
          </div>

          <DawatTimelineView plan={previewPlan} />
        </section>
      )}

      <section className="space-y-3" aria-label={copy.dawat.savedPlansTitle}>
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          {copy.dawat.savedPlansTitle}
        </h2>

        {plansQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : plansQuery.isError ? (
          <ErrorState
            message={plansQuery.error.message}
            onRetry={() => void plansQuery.refetch()}
          />
        ) : !plansQuery.data || plansQuery.data.length === 0 ? (
          <EmptyState
            title={copy.dawat.savedPlansEmptyTitle}
            description={copy.dawat.savedPlansEmptyBody}
          />
        ) : (
          <ul className="space-y-3" data-testid="dawat-saved-plans">
            {plansQuery.data.map((plan) => (
              <li
                key={plan.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dawat/${plan.id}`}
                      className="text-base font-semibold text-[var(--color-text)] hover:underline"
                    >
                      {plan.title}
                    </Link>
                    <Badge tone={plan.feasible ? "info" : "warn"}>
                      {plan.feasible ? copy.dawat.feasibleLabel : copy.dawat.infeasibleLabel}
                    </Badge>
                  </div>
                  <div className="text-xs text-[var(--color-muted)]">
                    {copy.dawat.startByLabel} {formatClockTime(plan.start_at)} ·{" "}
                    {plan.dishes.length} dishes · {plan.cooks} cook · {plan.burners} burners
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/dawat/${plan.id}`}>
                    <Button type="button" variant="secondary">
                      {copy.dawat.openPlanCta}
                    </Button>
                  </Link>
                  <Link href={`/dawat/${plan.id}/run`}>
                    <Button
                      type="button"
                      className="!rounded-full !border-transparent !bg-[var(--accent)] !px-6 !font-extrabold !text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] hover:!bg-[var(--accent-press)]"
                    >
                      {copy.dawat.startRunModeCta}
                    </Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
