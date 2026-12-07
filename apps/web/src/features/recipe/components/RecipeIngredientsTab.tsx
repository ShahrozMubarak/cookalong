"use client";

import { copy } from "@cookalong/config";
import { Badge, Button, Checkbox, ErrorState, Skeleton, Switch } from "@cookalong/ui";
import type { UnitOption } from "../hooks/useRecipePageData";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { useCookingStore } from "@/stores/cookingStore";

interface ScaledIngredientRow {
  id: string;
  raw_text: string;
  display_text: string;
  optional: boolean;
  note: string;
  desi_translation: {
    display_text: string;
    approx: true;
  } | null;
}

export function RecipeIngredientsTab({
  recipe,
  servings,
  onChangeServings,
  unitSystem,
  onChangeUnitSystem,
  strictScaling,
  onChangeStrictScaling,
  scaledData,
  scalingLoading,
  scalingError,
  matchingAllergens,
  onOpenShoppingList,
}: {
  recipe: MockRecipeDetail;
  servings: number;
  onChangeServings: (next: number) => void;
  unitSystem: UnitOption;
  onChangeUnitSystem: (next: UnitOption) => void;
  strictScaling: boolean;
  onChangeStrictScaling: (next: boolean) => void;
  scaledData:
    | {
        warnings: string[];
        ingredients: ScaledIngredientRow[];
      }
    | null
    | undefined;
  scalingLoading: boolean;
  scalingError: boolean;
  matchingAllergens: string[];
  onOpenShoppingList: () => void;
}) {
  const checkedIngredients = useCookingStore((s) => s.checkedIngredients);
  const toggleIngredient = useCookingStore((s) => s.toggleIngredient);

  const rows: ScaledIngredientRow[] =
    scaledData?.ingredients ??
    recipe.ingredients.map((item) => ({
      id: item.id,
      raw_text: item.raw_text,
      display_text: item.raw_text,
      optional: item.optional,
      note: item.note,
      desi_translation: null,
    }));

  const warnings = scaledData?.warnings ?? [];

  return (
    <section aria-label={copy.recipe.tabs.ingredients} className="space-y-4">
      {matchingAllergens.length > 0 ? (
        <div
          role="alert"
          className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm font-medium"
        >
          {`${copy.recipe.allergenBannerPrefix} ${matchingAllergens.join(", ")}`}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ui-border)] p-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{copy.recipe.servingsLabel}</span>
          <Button
            type="button"
            variant="secondary"
            aria-label="Decrease servings"
            onClick={() => onChangeServings(Math.max(1, servings - 1))}
          >
            −
          </Button>
          <span aria-live="polite" data-testid="servings-value" className="min-w-[2ch] text-center text-sm font-semibold">
            {servings}
          </span>
          <Button
            type="button"
            variant="secondary"
            aria-label="Increase servings"
            onClick={() => onChangeServings(Math.min(50, servings + 1))}
          >
            +
          </Button>
        </div>

        <Switch
          label={copy.recipe.strictScaling}
          checked={strictScaling}
          onCheckedChange={onChangeStrictScaling}
        />

        <div role="group" aria-label={copy.recipe.unitsLabel} className="flex flex-wrap gap-1">
          {(["original", "metric", "us", "desi"] as const).map((opt) => (
            <Button
              key={opt}
              type="button"
              variant={unitSystem === opt ? "primary" : "secondary"}
              aria-pressed={unitSystem === opt}
              onClick={() => onChangeUnitSystem(opt)}
            >
              {copy.recipe.unitOptions[opt]}
            </Button>
          ))}
        </div>
      </div>

      {warnings.length > 0 ? (
        <div role="status" className="border border-[var(--ui-border)] p-3 text-xs">
          {warnings.join(" ")}
        </div>
      ) : null}

      {scalingError ? <ErrorState message={copy.errors.unknown} /> : null}

      {scalingLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ui-border)] border border-[var(--ui-border)]">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1">
              <Checkbox
                label={row.display_text}
                checked={checkedIngredients.includes(row.id)}
                onCheckedChange={() => toggleIngredient(row.id)}
              />
              <div className="flex items-center gap-2 text-xs text-[var(--ui-muted)]">
                {row.desi_translation ? (
                  <Badge>{`${row.desi_translation.display_text}`}</Badge>
                ) : null}
                {row.optional ? <span>(optional)</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <Button type="button" variant="secondary" onClick={onOpenShoppingList}>
          {copy.recipe.addToShoppingList}
        </Button>
      </div>
    </section>
  );
}
