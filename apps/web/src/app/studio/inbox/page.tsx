import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { StudioInboxClient } from "@/features/studio/analytics/StudioInboxClient";

export const metadata: Metadata = {
  title: "Creator Inbox · " + BRAND_NAME,
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <StudioInboxClient />
    </AuthGuard>
  );
}
