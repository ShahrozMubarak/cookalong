import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
  title: `Admin AI Costs · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminCostsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <RoutePlaceholder title="Admin AI Costs" route="/admin/costs" access="admin" />
    </AuthGuard>
  );
}
