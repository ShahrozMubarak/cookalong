"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Sheet,
  useToast,
} from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { sessionKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";

const DEFAULT_PANTRY = ["salt", "water", "oil", "sugar", "pepper"];

interface FridgeMatchRow {
  recipe: RecipeCardItem;
  matched_count: number;
  missing_count: number;
  coverage_pct: number;
  missing_ingredients: Array<{ raw_text: string; canonical_name: string | null }>;
  substitutions_used: Array<{
    needed: string;
    use_from_fridge: string;
    ratio: string;
    note: string;
  }>;
}

export function FridgeClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();

  const [ingredientInput, setIngredientInput] = useState("");
  const [ingredients, setIngredients] = useState<string[]>(["chicken", "tomato"]);
  const [pantryStaples, setPantryStaples] = useState<string[]>(DEFAULT_PANTRY);
  const [pantryInput, setPantryInput] = useState("");
  const [pantryOpen, setPantryOpen] = useState(false);
  const [diet, setDiet] = useState("");
  const [maxTime, setMaxTime] = useState("");

  const profilePantry = (user as { prefs?: { pantry_staples?: string[] } } | null)?.prefs?.pantry_staples;
  const profileAllergens = useMemo(() => {
    const raw = (user as { prefs?: { avoid_allergens?: string[] } } | null)?.prefs?.avoid_allergens;
    return Array.isArray(raw) && raw.length > 0 ? raw : ["peanut"];
  }, [user]);

  useEffect(() => {
    if (Array.isArray(profilePantry) && profilePantry.length > 0) {
      setPantryStaples(profilePantry);
    }
  }, [profilePantry]);

  const ingredientSuggestQuery = useQuery({
    queryKey: ["taxonomy", "ingredients", ingredientInput],
    enabled: ingredientInput.trim().length >= 1,
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/taxonomy/ingredients?q=${encodeURIComponent(ingredientInput.trim())}&limit=6`,
      );
      if (!res.ok) return { data: [] as Array<{ id: string; name: string }> };
      return (await res.json()) as { data: Array<{ id: string; name: string }> };
    },
  });

  const fridgeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/search/fridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ingredients,
          pantry_staples: pantryStaples,
          ...(diet ? { diet } : {}),
          ...(maxTime ? { max_time: Number(maxTime) } : {}),
          avoid_allergens: profileAllergens,
          respect_profile: true,
        }),
      });
      if (!res.ok) throw new Error("Fridge search failed.");
      return (await res.json()) as { data: FridgeMatchRow[] };
    },
  });

  useEffect(() => {
    if (ingredients.length > 0 && !fridgeMutation.data && !fridgeMutation.isPending) {
      fridgeMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addIngredientChip = (rawName: string) => {
    const clean = rawName.trim().toLowerCase();
    if (!clean) return;
    setIngredients((cur) => (cur.includes(clean) ? cur : [...cur, clean]));
    setIngredientInput("");
  };

  const handleSavePantry = async () => {
    if (sessionStatus === "authed") {
      const res = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ prefs: { pantry_staples: pantryStaples } }),
      });
      if (!res.ok) throw new Error("Pantry update failed");
      await queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
    }
    setPantryOpen(false);
    fridgeMutation.mutate();
  };

  const handleAddMissingToShoppingList = async (entry: FridgeMatchRow) => {
    if (sessionStatus !== "authed") {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.fridge)}`);
      return;
    }
    const listsRes = await fetch("/api/v1/shopping-lists", { credentials: "include" });
    if (!listsRes.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    const listsBody = (await listsRes.json()) as { data: Array<{ id: string }> };
    let targetListId = listsBody.data[0]?.id;
    if (!targetListId) {
      const created = await fetch("/api/v1/shopping-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: "Shopping list" }),
      });
      if (created.ok) {
        targetListId = ((await created.json()) as { id: string }).id;
      }
    }
    if (!targetListId) throw new Error("Shopping list unavailable");

    const addRes = await fetch(`/api/v1/shopping-lists/${encodeURIComponent(targetListId)}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        items: entry.missing_ingredients.map((m) => ({
          name: m.canonical_name || m.raw_text,
          quantity: 1,
          source_recipe_id: entry.recipe.id,
        })),
      }),
    });
    if (!addRes.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    notify({ title: copy.fridge.addedMissingToast, tone: "success" });
  };

  return (
    <main className="mx-auto max-w-6xl sm:p-6 space-y-6">
      <header className="space-y-2 border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="type-h1 text-[color:var(--text)]">{copy.fridge.title}</h1>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setPantryOpen(true)}>
              {copy.fridge.pantryButton}
            </Button>
            <Link href={ROUTES.search} className="ui-touch-target inline-flex items-center underline text-sm">
              {copy.search.title}
            </Link>
          </div>
        </div>
        <p className="text-sm text-[var(--ui-muted)]">{copy.fridge.subtitle}</p>
      </header>

      <section className="border border-[var(--ui-border)] p-4 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addIngredientChip(ingredientInput);
          }}
          className="flex flex-wrap gap-2 items-end"
        >
          <div className="flex-1 min-w-[220px] relative">
            <Input
              label="Ingredients on hand"
              value={ingredientInput}
              onChange={(e) => setIngredientInput(e.target.value)}
              placeholder={copy.fridge.inputPlaceholder}
            />
            {(ingredientSuggestQuery.data?.data?.length ?? 0) > 0 && ingredientInput.trim().length > 0 ? (
              <ul
                role="listbox"
                aria-label="Ingredient autocomplete"
                className="absolute z-20 left-0 right-0 mt-1 border border-[var(--ui-border)] bg-[var(--ui-bg)]"
              >
                {ingredientSuggestQuery.data!.data.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--ui-surface)]"
                      onClick={() => addIngredientChip(item.name)}
                    >
                      {item.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <Button type="submit" variant="secondary">
            {copy.fridge.addIngredient}
          </Button>
        </form>

        <div className="flex flex-wrap gap-2" aria-label="Selected fridge ingredients">
          {ingredients.map((item) => (
            <Button
              key={item}
              type="button"
              variant="secondary"
              aria-label={`Remove ${item}`}
              onClick={() => setIngredients((cur) => cur.filter((x) => x !== item))}
            >
              {`${item} ×`}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="space-y-1">
            <span className="block text-xs text-[var(--ui-muted)]">{copy.search.dietLabel}</span>
            <select
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
              className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
            >
              <option value="">Any diet</option>
              <option value="halal">Halal</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="gluten-free">Gluten-free</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-[var(--ui-muted)]">{copy.search.maxTimeLabel}</span>
            <input
              type="number"
              min={5}
              max={240}
              value={maxTime}
              onChange={(e) => setMaxTime(e.target.value)}
              placeholder="Any"
              className="ui-touch-target w-28 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
            />
          </label>
          <Button type="button" disabled={ingredients.length === 0 || fridgeMutation.isPending} onClick={() => fridgeMutation.mutate()}>
            {copy.fridge.findRecipes}
          </Button>
        </div>
      </section>

      {fridgeMutation.isPending && <p role="status">Finding recipes for your ingredients…</p>}
      {fridgeMutation.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => fridgeMutation.mutate()} />
      ) : null}

      {fridgeMutation.data && fridgeMutation.data.data.length === 0 ? (
        <EmptyState title={copy.fridge.emptyTitle} description={copy.fridge.emptyBody} />
      ) : null}

      {fridgeMutation.data && fridgeMutation.data.data.length > 0 ? (
        <section className="cook-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {fridgeMutation.data.data.map((entry) => (
            <RecipeCard
              key={entry.recipe.id}
              recipe={entry.recipe}
              missingCount={entry.missing_count}
              extraFooter={
                <div className="space-y-2 border-t border-[var(--ui-border)] pt-2">
                  {entry.missing_ingredients.length > 0 ? (
                    <div className="flex flex-wrap gap-1 text-xs">
                      <span className="text-[var(--ui-muted)]">{`${copy.fridge.missingLabel}:`}</span>
                      {entry.missing_ingredients.map((m) => (
                        <Badge key={m.raw_text}>{m.canonical_name || m.raw_text}</Badge>
                      ))}
                    </div>
                  ) : null}
                  {entry.substitutions_used.map((sub) => (
                    <div key={sub.needed} className="text-xs text-[var(--ui-muted)]">
                      {`${copy.fridge.substitutionPrefix} Use ${sub.use_from_fridge} (${sub.ratio}) for ${sub.needed}`}
                    </div>
                  ))}
                  {entry.missing_ingredients.length > 0 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleAddMissingToShoppingList(entry).catch(() => notify({ title: "Couldn’t update your shopping list.", tone: "error" }))}
                    >
                      {copy.fridge.addMissingToList}
                    </Button>
                  ) : null}
                </div>
              }
            />
          ))}
        </section>
      ) : null}

      <Sheet open={pantryOpen} onOpenChange={setPantryOpen} title={copy.fridge.pantryTitle}>
        <div className="space-y-4 text-sm">
          <p className="text-[var(--ui-muted)]">{copy.fridge.pantryBody}</p>
          <div className="flex flex-wrap gap-2">
            {pantryStaples.map((s) => (
              <Button
                key={s}
                type="button"
                variant="secondary"
                onClick={() => setPantryStaples((cur) => cur.filter((x) => x !== s))}
              >
                {`${s} ×`}
              </Button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = pantryInput.trim().toLowerCase();
              if (clean && !pantryStaples.includes(clean)) {
                setPantryStaples((cur) => [...cur, clean]);
              }
              setPantryInput("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={pantryInput}
              onChange={(e) => setPantryInput(e.target.value)}
              placeholder="Add staple (e.g. cumin)"
              className="ui-touch-target flex-1 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
            />
            <Button type="submit" variant="secondary">
              {copy.fridge.addIngredient}
            </Button>
          </form>
          <Button type="button" onClick={() => void handleSavePantry().catch(() => notify({ title: "Couldn’t save pantry. Try again.", tone: "error" }))}>
            {copy.fridge.savePantry}
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
