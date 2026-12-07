import type { Metadata } from "next";
import { Suspense } from "react";
import { BRAND_NAME } from "@cookalong/config";
import { Skeleton } from "@cookalong/ui";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { RecipeBuilderClient } from "@/features/studio/builder/RecipeBuilderClient";

export const metadata: Metadata = {
  title: "Edit Recipe · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RecipeBuilderClient recipeId={id} />
      </Suspense>
    </AuthGuard>
  );
}
