"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { offlineManager } from "@/lib/offline";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { CookingModeClient } from "./CookingModeClient";

/**
 * Resolves a downloaded recipe pack from Dexie when the server could not fetch
 * the recipe (e.g. offline launch on `/cook/[recipeId]`).
 */
export function OfflineCookingFallback({
  recipeId,
  initialStep,
}: {
  recipeId: string;
  initialStep: number;
}) {
  const [packRecipe, setPackRecipe] = useState<MockRecipeDetail | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    offlineManager
      .getPack(recipeId)
      .then((pack) => {
        if (!cancelled) {
          setPackRecipe(pack?.recipeData ?? null);
          setChecked(true);
        }
      })
      .catch(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [recipeId]);

  if (!checked) {
    return (
      <main className="mx-auto max-w-xl p-6 text-sm" role="status">
        Loading offline recipe...
      </main>
    );
  }

  if (packRecipe) {
    return <CookingModeClient recipe={packRecipe} initialStep={initialStep} />;
  }

  return (
    <main className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">{copy.recipe.removedTitle}</h1>
      <p className="text-sm text-[var(--ui-muted)]">{copy.recipe.removedBody}</p>
      <Link href={ROUTES.explore} className="ui-touch-target inline-flex items-center underline text-sm">
        {copy.nav.explore}
      </Link>
    </main>
  );
}
