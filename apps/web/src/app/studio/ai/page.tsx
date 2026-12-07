import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioAiUsageClient } from "@/features/studio/analytics/StudioAiUsageClient";

export const metadata: Metadata = {
  title: "Studio AI Credits · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioAiUsageClient />
    </AuthGuard>
  );
}
