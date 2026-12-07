import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { CookingModeClient } from "@/features/cooking/components/CookingModeClient";
import { OfflineCookingFallback } from "@/features/cooking/components/OfflineCookingFallback";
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

  const parsedStep = Number.parseInt(step ?? "1", 10);
  const initialStep = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1;

  if (result.kind !== "ok") {
    return <OfflineCookingFallback recipeId={recipeId} initialStep={initialStep} />;
  }

  return <CookingModeClient recipe={result.recipe} initialStep={initialStep} />;
}
