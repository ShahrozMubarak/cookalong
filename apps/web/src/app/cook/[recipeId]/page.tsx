import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { CookingModeClient } from "@/features/cooking/components/CookingModeClient";
import { fetchRecipeForPage } from "@/features/recipe/server";

export const metadata: Metadata = {
  title: `Cooking Mode · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default async function CookingModePage({
  params,
  searchParams,
}: {
  params: Promise<{ recipeId: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const { recipeId } = await params;
  const { step } = await searchParams;
  const result = await fetchRecipeForPage(recipeId);

  if (result.kind !== "ok") {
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

  const parsedStep = Number.parseInt(step ?? "1", 10);
  const initialStep = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1;

  return <CookingModeClient recipe={result.recipe} initialStep={initialStep} />;
}
