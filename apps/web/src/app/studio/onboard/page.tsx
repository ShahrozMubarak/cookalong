import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioOnboardClient } from "@/features/studio/StudioOnboardClient";

export const metadata: Metadata = {
  title: "Creator Onboarding · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard>
      <StudioOnboardClient />
    </AuthGuard>
  );
}
