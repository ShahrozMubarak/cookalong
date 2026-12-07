import type { Metadata } from "next";
import { BRAND_NAME, copy } from "@cookalong/config";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { AdminFlagsClient } from "@/features/ops/AdminFlagsClient";

export const metadata: Metadata = {
  title: `${copy.admin.flagsTitle} · ${BRAND_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminFlagsPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <AdminFlagsClient />
    </AuthGuard>
  );
}
