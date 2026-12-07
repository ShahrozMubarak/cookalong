import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ModQueueClient } from "@/features/ops/ModQueueClient";

export const metadata: Metadata = {
  title: `${copy.moderation.title} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function ModPage() {
  return (
    <AuthGuard allowedRoles={["moderator", "admin"]}>
      <ModQueueClient />
    </AuthGuard>
  );
}
