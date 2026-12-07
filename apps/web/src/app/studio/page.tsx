import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioOverviewClient } from "@/features/studio/StudioOverviewClient";

export const metadata: Metadata = {
  title: `Creator Studio Overview · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioOverviewClient />
    </AuthGuard>
  );
}
