import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
  title: `Creator Studio Overview · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return (
    <AuthGuard allowedRoles={["creator", "admin"]}>
      <RoutePlaceholder title="Creator Studio Overview" route="/studio" access="creator" />
    </AuthGuard>
  );
}
