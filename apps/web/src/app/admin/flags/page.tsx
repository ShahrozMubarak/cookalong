import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { RoutePlaceholder } from "@/components/RoutePlaceholder";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

export const metadata: Metadata = {
  title: `Admin Feature Flags · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminFlagsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <RoutePlaceholder title="Admin Feature Flags" route="/admin/flags" access="admin" />
    </AuthGuard>
  );
}
