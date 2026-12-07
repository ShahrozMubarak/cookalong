import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { AdminMetricsClient } from "@/features/ops/AdminMetricsClient";

export const metadata: Metadata = {
  title: `${copy.admin.metricsTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminMetricsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <AdminMetricsClient />
    </AuthGuard>
  );
}
