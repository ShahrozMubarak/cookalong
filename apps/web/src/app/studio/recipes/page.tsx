import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioRecipesClient } from "@/features/studio/StudioRecipesClient";

export const metadata: Metadata = {
  title: "Studio Recipes · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioRecipesClient />
    </AuthGuard>
  );
}
