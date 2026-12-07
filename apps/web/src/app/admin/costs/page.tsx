import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { AdminCostsClient } from "@/features/ops/AdminCostsClient";

export const metadata: Metadata = {
  title: `${copy.admin.costsTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminCostsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <AdminCostsClient />
    </AuthGuard>
  );
}
