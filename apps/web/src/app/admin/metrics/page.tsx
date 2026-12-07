import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
  title: `Admin Metrics · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminMetricsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <RoutePlaceholder title="Admin Metrics" route="/admin/metrics" access="admin" />
    </AuthGuard>
  );
}
