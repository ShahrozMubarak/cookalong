import type { Metadata } from "next";
import { Suspense } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { Skeleton } from "@cookalong/ui";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { RecipeAnalyticsClient } from "@/features/studio/analytics/RecipeAnalyticsClient";

export const metadata: Metadata = {
  title: "Recipe Analytics · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RecipeAnalyticsClient recipeId={id} />
      </Suspense>
    </AuthGuard>
  );
}
