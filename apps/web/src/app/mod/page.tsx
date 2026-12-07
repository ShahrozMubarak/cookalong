import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
  title: `Moderation Queue · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function ModPage() {
  return (
    <AuthGuard allowedRoles={["moderator", "admin"]}>
      <RoutePlaceholder title="Moderation Queue" route="/mod" access="moderator" />
    </AuthGuard>
  );
}
