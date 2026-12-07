import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioNewRecipeClient } from "@/features/studio/StudioNewRecipeClient";

export const metadata: Metadata = {
  title: "New Recipe · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioNewRecipeClient />
    </AuthGuard>
  );
}
