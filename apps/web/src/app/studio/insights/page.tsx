import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioInsightsClient } from "@/features/studio/analytics/StudioInsightsClient";

export const metadata: Metadata = {
  title: "Studio Insights · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioInsightsClient />
    </AuthGuard>
  );
}
