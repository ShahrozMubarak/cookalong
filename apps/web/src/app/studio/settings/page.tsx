import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioSettingsClient } from "@/features/studio/StudioSettingsClient";

export const metadata: Metadata = {
  title: "Studio Settings · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioSettingsClient />
    </AuthGuard>
  );
}
